import { chromium, expect } from "@playwright/test";
import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

const site = process.argv[2] ?? "http://127.0.0.1:3062";
assert.match(site, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({
  executablePath:
    process.env.VIBEDESK_CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const errors = [];
async function scenario(name, run) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 940 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => errors.push(e.name));
  const click = (text) =>
    page
      .getByText(text, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
  const saved = () =>
    expect(page.locator("footer")).toContainText("Uloženo lokálně");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  const shot = async (label) => {
    if (process.env.AUDIT_SHOTS)
      await page.screenshot({
        path: process.env.AUDIT_SHOTS + "/" + label + ".png",
      });
  };
  async function upload(file, buffer, mimeType = "application/zip") {
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles({ name: file, mimeType, buffer });
  }
  async function download(button) {
    const pending = page.waitForEvent("download");
    await click(button);
    return readFile(await (await pending).path());
  }
  try {
    await run({ page, click, saved, frame, shot, upload, download });
    assert.deepEqual(errors, []);
    console.log("OK", name);
  } catch (e) {
    await shot("failure-" + name).catch(() => {});
    throw e;
  } finally {
    await context.close();
  }
}
const stream = (content) => ({
  contentType: "text/event-stream",
  body:
    "data: " +
    JSON.stringify({
      choices: [{ delta: { content }, finish_reason: "stop" }],
    }) +
    "\n\ndata: [DONE]\n\n",
});
const status = { ai: true, auth: true, paidEnabled: false };
const archive = (files) =>
  Buffer.from(
    zipSync(
      Object.fromEntries(
        Object.entries(files).map(([k, v]) => [k, strToU8(v)]),
      ),
    ),
  );
try {
  await scenario("klinika", async ({ page, click, frame, shot, upload }) => {
    const files = unzipSync(
      await readFile(
        new URL(
          "../docs/v2.1/studio-pramen/po-trech-upravach.zip",
          import.meta.url,
        ),
      ),
    );
    // Adapt an existing fixture. No inference and no real bookings.
    files["index.html"] = strToU8(
      strFromU8(files["index.html"])
        .replace("Moderní péče o zdraví", "Moderní zubní péče")
        .replace("индивидуálního", "individuálního"),
    );
    for (const k of Object.keys(files).filter((k) => k.endsWith(".html"))) {
      files[k] = strToU8(
        strFromU8(files[k])
          .replaceAll(
            'href="kontakt.html"',
            'href="kontakt.html" data-lang-cs="Kontakt" data-lang-en="Contact"',
          )
          .replace(
            'for="zprava-input"',
            'for="zprava-input" data-lang-cs="Zpráva *" data-lang-en="Message *"',
          )
          .replace('class="confirmation hidden"', 'class="form-confirmation"'),
      );
    }
    files["styles.css"] = strToU8(
      strFromU8(files["styles.css"]) +
        `
      .hero{background:#106867;color:white;padding:5vw 6vw}
      .hero h1,.hero p{color:white}
      .hero h1{font:normal clamp(38px,6vw,80px) Georgia,serif}
      .intro,.cta,#kontakt-form{padding:3vw 6vw}
      .intro article{display:flex;align-items:center;gap:4vw;margin-top:1rem}
      .intro img{width:37%}
      .button-primary{display:inline-block;padding:10px 24px;color:white;background:#106867;border-radius:20px}
      .header-inner{padding:18px 6vw;display:flex;align-items:center;gap:1em;flex-wrap:wrap}
      #main-nav ul{display:flex;gap:1em;list-style:none;flex-wrap:wrap}
      #main-nav a{text-decoration:none}
      @media(min-width:641px){#mobile-menu-toggle{display:none}}
      @media(max-width:640px){.intro article{display:block}.intro img{width:100%}#main-nav:not(.open){display:none}#main-nav.open{display:block}}
    `,
    );
    if (process.env.AUDIT_CLINIC)
      await writeFile(process.env.AUDIT_CLINIC, zipSync(files));
    await page.goto(site);
    await upload("Zubní klinika.zip", Buffer.from(zipSync(files)));
    await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
    await page.keyboard.press("Escape");
    await click("Náhled");
    await expect(frame.getByText(/Moderní zubní péče/)).toBeVisible();
    await click("Maximalizovat náhled");
    await expect(frame.locator("h1")).toHaveText("Studio Pramen");
    await expect(page.locator("iframe[title='Živý náhled']")).toHaveAttribute(
      "aria-busy",
      "false",
    );
    await expect(frame.locator(".hero h1")).toHaveCSS(
      "color",
      "rgb(255, 255, 255)",
    );
    await shot("klinika");
    await frame.locator(".button-primary").click();
    await frame.locator("#jmeno-input").fill("Test Pacient");
    await frame.locator("#email-input").fill("pacient@example.invalid");
    await frame.locator("#zprava-input").fill("Fiktivní žádost o prohlídku");
    await frame.locator("#submit-btn").click();
    await expect(frame.locator("#form-confirmation")).toContainText("Děkujeme");
    await expect(frame.locator("#form-confirmation")).toBeVisible();
    await shot("formular");
  });
  await scenario(
    "crm",
    async ({ page, click, frame, saved, shot, download, upload }) => {
      // Deterministic three-file response to exercise the review and persistence path.
      const files = {
        "index.html":
          '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="style.css"><main><small>ADRESÁŘ</small><h1>Zákazníci</h1><form><input placeholder="Jméno" required><button>Přidat</button></form><input type="search" placeholder="Hledat"><ul></ul></main><script src="crm.js"></script>',
        "style.css":
          "body{font:16px system-ui;background:#f2f6f7;color:#173938}main{margin:8% auto;width:80%}small{letter-spacing:.14em}li{display:flex;align-items:center;justify-content:space-between;border-top:1px solid #dfe9e8;padding:14px 0}ul{padding:0}input,button{padding:10px;border:1px solid #cbd9d7;border-radius:6px;margin:6px 6px 6px 0}button{background:#166a60;color:white}li button{background:white;color:#166a60}",
        "crm.js": `const form=document.querySelector("form"),field=form.querySelector("input"),search=document.querySelector("[type=search]"),list=document.querySelector("ul");
      const data=JSON.parse(localStorage.getItem("people")||"[]");
      function render(){list.replaceChildren();data.forEach((v,i)=>{if(!v.includes(search.value))return;const li=document.createElement("li"),b=document.createElement("button");li.textContent=v;b.textContent="Odebrat";b.onclick=()=>{data.splice(i,1);save()};li.append(b);list.append(li)})}
      function save(){localStorage.setItem("people",JSON.stringify(data));render()}
      form.onsubmit=e=>{e.preventDefault();data.push(field.value);field.value="";save()};search.oninput=render;render();`,
      };
      let calls = 0;
      await page.route("**/api", (route) => {
        const b = route.request().postDataJSON();
        if (b.action !== "chat") return route.fulfill({ json: status });
        assert.equal(b.paid, false);
        calls++;
        return route.fulfill(
          stream(
            '@@APP {"id":"new","rev":0,"name":"Adresář"}\n' +
              Object.entries(files)
                .map(([k, v]) => "@@FILE " + k + "\n" + v + "\n@@END\n")
                .join("") +
              "@@DONE",
          ),
        );
      });
      await page.goto(site);
      await page
        .locator(".box textarea")
        .fill(
          "Vytvoř adresář zákazníků s vyhledáváním, přidáním a odebráním. Odděl HTML, CSS a JavaScript.",
        );
      await page.getByTitle("Odeslat", { exact: true }).click();
      await click("Zkontrolovat změnu");
      await shot("revize");
      await click("Přijmout");
      await click("Náhled");
      await page.getByLabel("Ukládat data náhledu").check();
      await expect(page.locator("iframe[title='Živý náhled']")).toHaveAttribute(
        "aria-busy",
        "false",
      );
      for (const name of ["Jana Malá", "Adam Černý"]) {
        await frame.getByPlaceholder("Jméno").fill(name);
        await frame.getByText("Přidat").click();
      }
      await expect(frame.locator("li")).toHaveCount(2);
      await shot("crm");
      await frame.getByPlaceholder("Hledat").fill("Adam");
      await expect(frame.locator("li")).toHaveCount(1);
      await frame.getByText("Odebrat").click();
      await frame.getByPlaceholder("Hledat").clear();
      await expect(frame.locator("li")).toContainText("Jana Malá");
      await saved();
      await page.reload();
      await click("Náhled");
      await expect(frame.locator("li")).toHaveCount(1);
      await expect(frame.locator("li")).toContainText("Jana Malá");
      await click("Projekty");
      const bytes = await download("Exportovat projekt");
      const before = JSON.parse(bytes.toString()).project;
      await upload("Adresář.json", bytes, "application/json");
      await expect(page.getByRole("dialog", { name: "Projekty" })).toBeHidden();
      await saved();
      await click("Projekty");
      const after = JSON.parse(
        (await download("Exportovat projekt")).toString(),
      ).project;
      assert.notEqual(before.id, after.id);
      assert.deepEqual(after.items, before.items);
      assert.equal(calls, 1);
    },
  );
  await scenario(
    "finance",
    async ({ page, click, frame, saved, shot, upload }) => {
      await page.goto(site);
      const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1"><title>Bilance</title>
        <style>
          body{font:16px system-ui;color:#162e52;padding:6%;margin:0;background:#f6f9fc}
          header,section{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
          h1{font-size:23px}select{font:inherit;padding:8px}article{padding:24px;background:white;border-radius:12px;margin:18px 0}
          output{display:block;font-size:38px;font-weight:600;color:#087264}
          meter{display:block;width:100%;height:24px}b{font-variant-numeric:tabular-nums}
        </style></head><body>
        <header><h1>Výsledek hospodaření</h1><select aria-label="Období"><option>Leden</option><option>Únor</option></select></header>
        <article>Provozní zisk<output></output><small></small></article>
        <section>Výnosy<b></b></section><meter max="100000" aria-label="Výnosy"></meter>
        <section>Náklady<b></b></section><meter max="100000" aria-label="Náklady"></meter>
        <script>
          const s=document.querySelector("select");
          s.onchange=()=>{
            const values=[[82000,45000],[92000,34000]][s.selectedIndex];
            const profit=values[0]-values[1];
            document.querySelector("output").textContent=profit+" Kč";
            document.querySelector("small").textContent="Marže "+(100*profit/values[0]).toFixed(1).replace(".",",")+" %";
            values.forEach((value,i)=>{
              document.querySelectorAll("b")[i].textContent=value+" Kč";
              document.querySelectorAll("meter")[i].value=value;
            });
          };
          s.onchange();
        </script></body></html>`;
      await upload("Bilance.html", Buffer.from(html), "text/html");
      await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
      await page.keyboard.press("Escape");
      await click("Náhled");
      await expect(frame.locator("output")).toHaveText("37000 Kč");
      await frame.getByLabel("Období").selectOption("Únor");
      await expect(frame.locator("output")).toHaveText("58000 Kč");
      await saved();
      await expect(frame.locator("small")).toHaveText("Marže 63,0 %");
      await expect(frame.locator("meter").nth(1)).toHaveJSProperty(
        "value",
        34000,
      );
      await expect(page.locator("iframe[title='Živý náhled']")).toHaveAttribute(
        "aria-busy",
        "false",
      );
      await shot("finance");
      await page.reload();
      await saved();
      await click("Náhled");
      await expect(frame.locator("output")).toHaveText("37000 Kč");
      await frame.getByLabel("Období").selectOption("Únor");
      await expect(frame.locator("output")).toHaveText("58000 Kč");
    },
  );
  await scenario("dokument", async ({ page, click, saved, shot, download }) => {
    await page.goto(site);
    await click("Dokument");
    const document =
      "# Plán předání zákaznického portálu\n\n**Verze 1.0** · interní návrh\n\n## Přejímací kritéria\n\n- Údaje zůstávají dostupné po restartu.\n- Tým ověřil obnovu ze zálohy.\n\n## Harmonogram\n\n| Úkol | Odpovědnost | Termín |\n| --- | --- | --- |\n| Kontrola importu | QA | 18. 12. |\n| Předání | Vedoucí týmu | 21. 12. |";
    await page.locator(".paper").fill(document);
    await saved();
    await page.reload();
    await expect(page.locator(".paper")).toHaveValue(document);
    await page.locator(".paper").fill(document.replace("21. 12.", "22. 12."));
    await saved();
    await click("Náhled");
    await expect(page.locator(".right table")).toContainText("22. 12.");
    await shot("dokument");
    const xml = strFromU8(
      unzipSync(await download("DOCX"))["word/document.xml"],
    );
    assert.ok(
      xml.includes("<w:tbl>") &&
        xml.includes("22. 12.") &&
        !xml.includes("21. 12."),
    );
  });
  await scenario(
    "uprava",
    async ({ page, click, frame, saved, shot, upload, download }) => {
      const files = {
        "index.html":
          '<a href="cenik.html">Ceník</a><button onclick="this.textContent=42">Test</button>',
        "cenik.html": "<!doctype html><h1>Ceník</h1><p>900 Kč</p>",
      };
      for (let i = 0; i < 98; i++)
        files["records/" + i + ".json"] = JSON.stringify({
          i,
          name: "Nesouvisející záznam " + i,
        });
      let calls = 0;
      await page.route("**/api", (route) => {
        const b = route.request().postDataJSON();
        if (b.action !== "chat") return route.fulfill({ json: status });
        assert.equal(b.paid, false);
        calls++;
        const input = b.messages.at(-1).content;
        assert.ok(!input.includes("Nesouvisející záznam"));
        const item = input
          .split("\n")
          .filter((t) => t.startsWith('{"id":'))
          .map((t) => JSON.parse(t))
          .find((x) => x.path === "cenik.html");
        return route.fulfill(
          stream(
            JSON.stringify({
              type: "replace",
              id: item.id,
              rev: item.rev,
              path: item.path,
              before: "<p>900 Kč</p>",
              value: "<p>800 Kč</p>",
            }),
          ),
        );
      });
      await page.goto(site);
      await upload("Služby.zip", archive(files));
      await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
      await page.keyboard.press("Escape");
      await page
        .locator(".box textarea")
        .fill("V souboru cenik.html změň cenu na 800 Kč.");
      await page.getByTitle("Odeslat", { exact: true }).click();
      await click("Odeslat k AI");
      await click("Zkontrolovat změnu");
      await shot("diff");
      await click("Přijmout");
      await saved();
      await page.reload();
      await click("Náhled");
      await frame.getByText("Test").click();
      await expect(frame.getByText("42")).toBeVisible();
      await frame.getByText("Ceník").click();
      await expect(frame.getByText("800 Kč")).toBeVisible();
      const actual = unzipSync(await download("ZIP"));
      assert.equal(Object.keys(actual).length, 100);
      files["cenik.html"] = files["cenik.html"].replace("900", "800");
      for (const [k, v] of Object.entries(files))
        assert.deepEqual(actual[k], strToU8(v));
      assert.equal(calls, 1);
    },
  );
  await scenario("obnova", async ({ page, click, saved, shot }) => {
    await page.goto(site);
    await click("Dokument");
    const text = "Rozpracovaný dokument • místní kopie";
    await page.locator(".paper").fill(text);
    await saved();
    await page.context().setOffline(true);
    await page.locator(".paper").press("End");
    await page.locator(".paper").pressSequentially(" 12");
    await saved();
    assert.equal(await page.evaluate(() => navigator.onLine), false);
    await shot("offline");
    const cdp = await page.context().newCDPSession(page);
    const crashed = page.waitForEvent("crash");
    void cdp.send("Page.crash").catch(() => {});
    await crashed;
    await page.close();
    await page.context().setOffline(false);
    const replacement = await page.context().newPage();
    await replacement.goto(site);
    await expect(replacement.locator(".paper")).toHaveValue(text + " 12");
    await replacement.close();
  });
} finally {
  await browser.close();
}
