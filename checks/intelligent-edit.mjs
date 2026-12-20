import { chromium, expect } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

const site = new URL(process.env.ENGINE_SITE || "http://127.0.0.1:3068").origin;
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(site))
  throw Error("Benchmark vyžaduje místní server.");

const files = Object.fromEntries(
  Array.from({ length: 50 }, (_, index) => [
    "src/fixture-" + index + ".js",
    Array.from(
      { length: 205 },
      (_, i) => "export const entry" + i + " = " + (i + index) + ";",
    ).join("\n"),
  ]),
);
files["index.html"] =
  '<h1 id="heading">Původní ceník</h1><input id="amount" type="number" value="5"><button id="calculate">Spočítat</button><output id="result">0</output><script src="logic.js"></script><script src="ui.js"></script>';
files["logic.js"] =
  "function computeFictionalTotal(amount) { return amount * 2; }";
files["ui.js"] =
  'document.querySelector("#calculate").onclick = () => { const total = computeFictionalTotal(Number(document.querySelector("#amount").value)); document.querySelector("#result").textContent = String(total); };';
files["README.md"] = "# Fiktivní ceník";
const cArchive = Buffer.from(
  zipSync(
    Object.fromEntries(
      Object.entries(files).map(([name, text]) => [name, strToU8(text)]),
    ),
  ),
);
const repairZip = process.env.ENGINE_REPAIR_ZIP;
const archive = repairZip ? await readFile(repairZip) : cArchive;
const source = repairZip
  ? Object.fromEntries(
      Object.entries(unzipSync(archive)).map(([path, data]) => [
        path,
        strFromU8(data),
      ]),
    )
  : files;

const auth = await fetch(site + "/api", {
  method: "POST",
  headers: { Origin: site, "Content-Type": "application/json" },
  body: JSON.stringify({
    action: "login",
    password: process.env.DESK_PASSWORD,
  }),
});
assert.equal(auth.status, 200);
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
try {
  const ctx = await browser.newContext();
  await ctx.addCookies([
    {
      name: "desk",
      value: auth.headers.get("set-cookie").split(";")[0].split("=")[1],
      url: site,
      httpOnly: true,
      sameSite: "Strict",
    },
  ]);
  const page = await ctx.newPage();
  const calls = [];
  page.on("request", (req) => {
    if (!req.url().endsWith("/api") || req.method() !== "POST") return;
    const data = req.postDataJSON();
    if (data.action !== "chat") return;
    assert.equal(data.paid, false);
    const input = data.messages.at(-1).content;
    let selected;
    if (data.stage === "edit-files")
      selected = JSON.parse(input.split("\n")[0]).path;
    calls.push({
      stage: data.stage,
      chars: input.length,
      selected,
      sentIrrelevantSource: input.includes("export const entry204"),
    });
  });
  const click = (name) =>
    page
      .getByText(name, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
  await page.goto(site);
  await page.locator(".model").click();
  await page
    .getByPlaceholder("Hledat model")
    .fill(process.env.ENGINE_MODEL || "nvidia/nemotron-3.5-super-vl:free");
  await page.getByRole("dialog").locator(".row button.grow").first().click();
  await page.locator('input[type="file"]').first().setInputFiles({
    name: "Fiktivní ceník.zip",
    mimeType: "application/zip",
    buffer: archive,
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await click("Pravidla běhu");
  await page.getByLabel("Automaticky pokračovat").check();
  await page.keyboard.press("Escape");
  if (!repairZip) {
    await click("Náhled");
    const frame = page.frameLocator('iframe[title="Živý náhled"]');
    await frame.getByRole("button", { name: "Spočítat" }).click();
    await expect(frame.locator("#result")).toHaveText("10");
    await click("Kód");
  }
  await click(repairZip ? "index.html" : "logic.js");
  await click("Do kontextu");
  await click("Zpět do chatu");
  await page.getByLabel("Pracovní režim").selectOption("AGENT");
  const task = repairZip
    ? [
        "Oprav integraci DOM modulů tohoto projektu přesně ve třech souborech index.html, tasks.js a main.js. Zachovej zbytek kódu. Použij doslovné operace replace / replaceBatch.",
        'V tasks.js změň document.querySelector("#tasks") na document.querySelector("#tasks-list"). V index.html změň <ul id="tasks"></ul> na <ul id="tasks-list"></ul>. Sekce id="tasks" zůstane. Změň id="task-due" na id="due" a id="task-priority" na id="priority", aby odpovídaly tasks.js.',
        'V main.js za řádkem section.hidden = section.id !== id; nastav také section.classList.toggle("visible", section.id === id);. CSS zobrazuje pouze section[id].visible.',
        'V index.html nahraď prázdné projects-ui potřebnými prvky: <form id="project-form"><input id="project-title" required><select id="project-customer"></select><button>Přidat projekt</button></form><div id="projects-list"></div>. Nahraď customers-ui: <form id="customer-form"><input id="customer-name" required><input id="customer-email" type="email"><button>Přidat zákazníka</button></form><div id="customers-list"></div>.',
        'V index.html nahraď prázdné invoices-ui prvky <form id="invoice-form"><select id="invoice-customer"></select><input id="invoice-date" type="date"><div id="invoice-items"></div><button id="add-invoice-item" type="button">Přidat položku</button><output id="invoice-total"></output><button>Uložit fakturu</button></form><input id="invoice-search"><select id="invoice-filter"><option value="all">Vše</option><option value="today">Dnes</option></select><div id="invoice-list"></div>. Neměň kód faktur.',
        'Doplň do dashboard-stats prvky s id dashboard-projects, dashboard-customers, dashboard-tasks a dashboard-invoices. Do calendar-ui vlož stats-open, stats-closed a calendar-list. K tlačítku export-csv přidej data-action="export-tasks". Neměň ostatní zdrojové soubory.',
      ].join("\n")
    : "V existujícím ceníku naprav dvě konkrétní změny bez přepisování souborů.\n" +
      "V logic.js ve funkci computeFictionalTotal použij trojnásobek. Presný úryvek amount * 2 nahraď amount * 3.\n" +
      "V index.html přejmenuj nadpis Původní ceník na Aktualizovaný ceník. Zachovej formulář, ID prvků i všechny ostatní soubory.";
  await page.locator(".box textarea").fill(task);
  const began = Date.now();
  await page.getByTitle("Odeslat", { exact: true }).click();
  const permit = page.getByRole("dialog", {
    name: "Spustit automatické kroky",
  });
  await permit.getByRole("button", { name: "Spustit", exact: true }).click();
  const proposal = page.getByText("Zkontrolovat změnu", { exact: true });
  const stopped = page
    .locator(".assistant .result strong")
    .filter({ hasText: /^Nedokončená odpověď$/ });
  for (;;) {
    await proposal.or(stopped).last().waitFor({ timeout: 270000 });
    if (await proposal.count()) break;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if ((await stopped.count()) && !(await proposal.count()))
      throw Error(
        await page
          .locator(".assistant .result [role=alert]")
          .last()
          .innerText(),
      );
  }
  await click("Zkontrolovat změnu");
  const diff = page.getByRole("dialog", { name: "Návrh změny" });
  const second = repairZip ? "tasks.js" : "logic.js";
  await diff.locator("summary").filter({ hasText: second }).click();
  await expect(
    diff.locator(".add").filter({
      hasText: repairZip ? 'querySelector("#tasks-list")' : "amount * 3",
    }),
  ).toBeVisible();
  await expect(
    diff.locator(".add").filter({
      hasText: repairZip ? '<ul id="tasks-list">' : "Aktualizovaný ceník",
    }),
  ).toBeVisible();
  await click("Přijmout");
  await click("Náhled");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  if (repairZip) {
    await page.getByRole("checkbox", { name: "Ukládat data náhledu" }).check();
    await frame.locator("#title").fill("Fiktivní ověřovací úkol");
    await frame.locator("#add").click();
    await expect(frame.locator("#tasks-list")).toContainText(
      "Fiktivní ověřovací úkol",
    );
    await click("Restart");
    await expect(frame.locator("#tasks-list")).toContainText(
      "Fiktivní ověřovací úkol",
    );
  } else {
    await frame.getByRole("button", { name: "Spočítat" }).click();
    await expect(frame.locator("#result")).toHaveText("15");
    await expect(frame.locator("#heading")).toHaveText("Aktualizovaný ceník");
    await page.getByTitle("Zpět", { exact: true }).click();
    await frame.getByRole("button", { name: "Spočítat" }).click();
    await expect(frame.locator("#result")).toHaveText("10");
  }
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  const usage = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("VibeDesk");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const read = req.result
            .transaction("desk", "readonly")
            .objectStore("desk")
            .get(1);
          read.onsuccess = () => {
            resolve(read.result.data.projects.flatMap((p) => p.studio.usage));
            req.result.close();
          };
          read.onerror = () => reject(read.error);
        };
      }),
  );
  assert(calls.every((call) => !call.sentIrrelevantSource));
  console.log(
    JSON.stringify({
      files: Object.keys(source).length,
      lines: Object.values(source).reduce(
        (count, text) => count + text.split("\n").length,
        0,
      ),
      ms: Date.now() - began,
      projectChars: Object.values(source).join("").length,
      calls,
      usage,
    }),
  );
} finally {
  await browser.close();
}
