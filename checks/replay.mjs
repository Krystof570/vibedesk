import { chromium, expect } from "@playwright/test";
import fs from "node:fs";
fs.mkdirSync("test-results", { recursive: true });
const br = await chromium.launch({
  executablePath: fs.existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
const read = (k) =>
  fs
    .readFileSync(new URL("./fixtures/" + k + ".txt", import.meta.url), "utf8")
    .trim();
const target = process.env.STREAM_TEST_SITE || "http://127.0.0.1:3044";
try {
  for (const k of ["ultra", "chap", "finalapp"]) {
    const p = await br.newPage({ viewport: { width: 1600, height: 950 } });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    const approval = p.getByRole("dialog", { name: "Odeslat zadání k AI" });
    await p.addLocatorHandler(approval, () =>
      approval
        .getByRole("button", { name: "Odeslat k AI", exact: true })
        .click(),
    );
    const click = (s) => p.getByText(s, { exact: true }).first().click();
    const shot = async (n) => {
      await p.waitForTimeout(390);
      await p.screenshot({
        path: (process.env.SHOTS || "test-results") + "/" + n + ".png",
      });
    };
    let op = read(k);
    await p.route("**/api", (route) => {
      const b = route.request().postDataJSON();
      if (b.action !== "chat")
        return route.fulfill({ json: { auth: true, ai: true } });
      let out = op;
      if (
        op.includes('"id":"doc"') ||
        op.includes('"id":"finance"') ||
        op.includes('"id": "finance"')
      ) {
        const { id, rev, path } = JSON.parse(
          b.messages.at(-1).content.split("\n")[0],
        );
        out = JSON.stringify({ ...JSON.parse(op), id, rev, path });
      }
      return route.fulfill({
        contentType: "text/event-stream",
        body:
          "data: " +
          JSON.stringify({
            choices: [{ delta: { content: out }, finish_reason: "stop" }],
          }) +
          "\n\ndata: [DONE]\n\n",
      });
    });
    await p.goto(target);
    const send = async (msg) => {
      await p.locator(".box textarea").fill(msg);
      await p.getByTitle("Odeslat", { exact: true }).click();
      await p.getByText("Zkontrolovat změnu").waitFor();
      if (k === "ultra") await shot("chat");
      await click("Zkontrolovat změnu");
      await click("Přijmout");
    };
    const context = async () => {
      await click("Do kontextu");
      await click("Zpět do chatu");
    };
    if (k === "chap") {
      await click("Dokument");
      const text =
        "# 1. Úvod\n\nPraha\n\n# 2. Cesta\n\nVlakem\n\n# 3. Město\n\nTřetí kapitola je krátká.\n\n# 4. Přehled\n\n|Den|Cíl|\n|---|---|\n|Pá|Most|\n\n# 5. Závěr\n\nNávrat";
      const paper = p.locator(".paper");
      await paper.fill(text);
      await paper.evaluate(
        (e, s) =>
          e.setSelectionRange(
            e.value.indexOf(s),
            e.value.indexOf(s) + s.length,
          ),
        JSON.parse(op).before,
      );
      await context();
      await send("Rozšiř jen třetí kapitolu.");
      await expect(paper).toHaveValue(
        text.replace(JSON.parse(op).before, JSON.parse(op).value),
      );
      const dl = p.waitForEvent("download");
      await click("DOCX");
      await (await dl).saveAs("test-results/kapitoly.docx");
      await click("Náhled");
      await shot("dokument");
      await p.pdf({ path: "test-results/kapitoly.pdf" });
    } else {
      await send(
        "Vytvoř aplikaci pro správu osobních financí s grafy a filtrem.",
      );
      await p.locator(".cm-content").waitFor();
      await p.reload();
      await p.locator(".cm-content").waitFor();
      if (k === "ultra") await shot("studio");
      const f = (s) => p.frameLocator("iframe").locator("#" + s);
      await click("Náhled");
      if (k === "ultra") {
        await f("amount").fill("2300");
        await f("category").fill("Mzda");
        await f("form").locator("[type=submit]").click();
        await expect(f("form").locator("button")).toBeVisible();
        await expect(p.frameLocator("iframe").locator("body")).toContainText(
          "Mzda",
        );
        await shot("nahled");
        console.log(
          (await p.frameLocator("iframe").locator("body").innerText()).slice(
            0,
            480,
          ),
        );
      } else {
        for (const budget of [false, true]) {
          if (budget) {
            await click("Kód");
            await context();
            op = read("budget2");
            await send("Přidej měsíční rozpočet.");
            if (!(await p.locator("iframe").count())) await click("Náhled");
            await f("budget").fill("500");
          }
          for (const [type, amount, cat] of [
            ["in", "1100", "Mzda"],
            ["out", "210", "Jídlo"],
          ]) {
            await f("type").selectOption(type);
            await f("amount").fill(amount);
            await f("category").fill(cat);
            await f("add").click();
          }
          await expect(f("balance")).toHaveText("890");
          await expect(f("chart").locator("rect")).toHaveCount(2);
          await f("filter").fill("Mzda");
          await expect(f("list").locator("tr")).toHaveCount(2);
          await f("filter").fill("");
          await f("dark").click();
          await expect(p.frameLocator("iframe").locator("body")).toHaveClass(
            "dark",
          );
          if (budget) await expect(f("left")).toHaveText("290.00");
          for (const ext of ["CSV", "JSON"]) {
            await f(ext === "CSV" ? "csv" : "save").click();
            const dl = p.waitForEvent("download");
            await click("Stáhnout " + ext + " z náhledu");
            const buf = fs.readFileSync(await (await dl).path());
            expect(buf.toString()).toContain("Jídlo");
            if (ext === "JSON") {
              await f("list").locator("button").first().click();
              await expect(f("balance")).toHaveText("-210");
              await f("load").setInputFiles({
                name: "data.json",
                mimeType: "application/json",
                buffer: buf,
              });
              await expect(f("balance")).toHaveText("890");
            }
          }
          console.log("finance OK budget", budget);
          if (budget) await shot("rozpocet");
        }
      }
    }
    expect(errors).toEqual([]);
    console.log(k, "ok");
    await p.close();
  }
} finally {
  await br.close();
}
