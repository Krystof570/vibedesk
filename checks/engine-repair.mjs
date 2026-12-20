import { chromium, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const url = new URL(process.env.ENGINE_SITE || "http://127.0.0.1:3068").origin;
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url))
  throw Error("Benchmark vyžaduje místní server.");
const zip = process.env.ENGINE_ZIP;
if (!zip)
  throw Error(
    "ENGINE_ZIP musí ukazovat na fiktivní Business Workspace z živého benchmarku.",
  );
const auth = await fetch(url + "/api", {
  method: "POST",
  headers: { Origin: url, "Content-Type": "application/json" },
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
      url,
      httpOnly: true,
      sameSite: "Strict",
    },
  ]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  for (const [name, button] of [["Odeslat zadání k AI", "Odeslat k AI"]]) {
    const dialog = page.getByRole("dialog", { name, exact: true });
    await page.addLocatorHandler(dialog, () =>
      dialog.getByRole("button", { name: button, exact: true }).click(),
    );
  }
  const click = (s) =>
    page
      .getByText(s, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
  await page.goto(url);
  await page.locator(".model").click();
  await page
    .getByPlaceholder("Hledat model")
    .fill("nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free");
  await page.getByRole("dialog").locator(".row button.grow").first().click();
  await page.locator('input[type="file"]').first().setInputFiles(zip);
  const context = page.getByRole("dialog", { name: "Kontext", exact: true });
  if (await context.isVisible()) await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Náhled", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await click("Náhled");
  await page.getByRole("checkbox", { name: "Ukládat data náhledu" }).check();
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await frame.locator("#title").fill("Fiktivní ověřovací položka");
  await frame.locator("#qty").fill("2");
  await frame.locator("#price").fill("50");
  await frame.locator("#add").click();
  await expect(frame.locator("#orders")).toContainText(
    "Fiktivní ověřovací položka",
  );
  await click("Restart");
  await expect(frame.locator("#orders")).not.toContainText(
    "Fiktivní ověřovací položka",
  );
  console.log(
    JSON.stringify({
      detected:
        "Order was visible before restart and disappeared after restart",
    }),
  );
  await click("Kód");
  await click("app.js");
  await click("Do kontextu");
  await click("Zpět do chatu");
  await page.getByLabel("Pracovní režim").selectOption("DEBUG");
  await page
    .locator(".box textarea")
    .fill(
      "Oprav jednu konkrétní chybu v app.js. Test v náhledu s povoleným uložením přidá zakázku, po restartu se nezobrazí. orders.js již vytváří globální instanci ordersManager a volá její load(). UI však ve svém konstruktoru vytváří druhou instanci bez načtení. Připrav jednu cílenou JSON operaci replace pro app.js se správným id a revizí. Zachovej ostatní chování.",
    );
  const start = Date.now();
  await page.getByTitle("Odeslat", { exact: true }).click();
  await page
    .getByText("Zkontrolovat změnu", { exact: true })
    .waitFor({ timeout: 180000 });
  await click("Zkontrolovat změnu");
  const diff = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(diff.locator(".del")).toContainText("new OrdersManager()");
  await click("Přijmout");
  console.log(JSON.stringify({ repairMs: Date.now() - start }));
  await click("Náhled");
  await expect(frame.locator("#orders")).toContainText(
    "Fiktivní ověřovací položka",
  );
  await click("Restart");
  await expect(frame.locator("#orders")).toContainText(
    "Fiktivní ověřovací položka",
  );
  await expect(frame.locator("#total")).toContainText("100");
  await frame.locator("#export").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    click("Stáhnout CSV z náhledu"),
  ]);
  const csv = await readFile(await download.path(), "utf8");
  assert(csv.includes("Fiktivní ověřovací položka"));
  const use = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("VibeDesk");
        req.onsuccess = () => {
          const q = req.result
            .transaction("desk", "readonly")
            .objectStore("desk")
            .get(1);
          q.onsuccess = () => {
            const v = q.result.data.projects
              .flatMap((p) => p.studio.usage)
              .at(-1);
            resolve(v);
            req.result.close();
          };
          q.onerror = () => reject(q.error);
        };
        req.onerror = () => reject(req.error);
      }),
  );
  console.log(
    JSON.stringify({ validated: ["restart", "total", "CSV"], usage: use }),
  );
} finally {
  await browser.close();
}
