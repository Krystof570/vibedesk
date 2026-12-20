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
      'Oprav dvě konkrétní regresní chyby ve stejném připojeném app.js. Po restartu zmizí zakázka, protože orders.js načítá globální instanci ordersManager a app.js vytváří jinou. Součet je 0, protože volání vynechává parametr title metody addOrder(id, title, qty, price). Vrať jednu JSON operaci replaceBatch pro připojené id a rev. Pole edits musí mít přesně dvě položky, každá path "app.js". První before "this.ordersManager = new OrdersManager();" a value "this.ordersManager = ordersManager;". Druhá before "this.ordersManager.addOrder(id, qty, price);" a value "this.ordersManager.addOrder(id, id, qty, price);". Zachovej ostatní kód.',
    );
  const start = Date.now();
  await page.getByTitle("Odeslat", { exact: true }).click();
  await click("Odeslat k AI");
  const proposal = page.getByText("Zkontrolovat změnu", { exact: true });
  const blocker = page
    .locator(".assistant .result strong")
    .filter({ hasText: /^Nedokončená odpověď$/ });
  await expect(proposal.or(blocker)).toBeVisible({ timeout: 170000 });
  if (!(await proposal.isVisible())) {
    const reason = await page
      .locator(".assistant .result [role=alert]")
      .textContent();
    throw Error(reason || "Model nedokončil cílenou opravu.");
  }
  await click("Zkontrolovat změnu");
  const diff = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(
    diff.locator(".del").filter({ hasText: "new OrdersManager()" }),
  ).toBeVisible();
  await expect(
    diff.locator(".del").filter({ hasText: "addOrder(id, qty, price)" }),
  ).toBeVisible();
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
  console.log(
    JSON.stringify({
      verified:
        "The original order remains after the approved repair and restart",
    }),
  );
  await frame.locator("#title").fill("Druhá ověřovací zakázka");
  await frame.locator("#qty").fill("2");
  await frame.locator("#price").fill("50");
  await frame.locator("#add").click();
  await expect(frame.locator("#orders")).toContainText(
    "Druhá ověřovací zakázka",
  );
  await expect(frame.locator("#total")).toContainText("100");
  await frame.locator("#export").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    click("Stáhnout CSV z náhledu"),
  ]);
  const csv = await readFile(await download.path(), "utf8");
  assert(
    csv.includes("Fiktivní ověřovací položka") &&
      csv.includes("Druhá ověřovací zakázka"),
  );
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
