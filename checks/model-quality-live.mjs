import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

const [provider, model, ...tasks] = process.argv.slice(2);
const site = new URL(process.env.ENGINE_SITE || "http://127.0.0.1:3072").origin;
assert.match(site, /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/);
assert(provider && model && tasks.length, "Zadej poskytovatele, ID modelu a ID úloh.");
const auth = await fetch(site + "/api", {
  method: "POST",
  headers: { Origin: site, "Content-Type": "application/json" },
  body: JSON.stringify({ action: "login", password: process.env.DESK_PASSWORD }),
});
assert.equal(auth.status, 200);
const browser = await chromium.launch({ executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined });
try {
  const context = await browser.newContext();
  await context.addCookies([{
    name: "desk", value: auth.headers.get("set-cookie").split(";")[0].split("=")[1],
    url: site, httpOnly: true, sameSite: "Strict",
  }]);
  const page = await context.newPage();
  const usage = [];
  page.on("request", (request) => {
    if (!request.url().endsWith("/api") || request.method() !== "POST") return;
    const body = request.postDataJSON();
    if (body.action !== "chat") return;
    assert.equal(body.paid, false);
    assert.equal(body.provider, provider);
    assert.equal(body.model, model);
    usage.push(request);
  });
  const click = (name) => page.getByText(name, { exact: true }).filter({ visible: true }).first().click();
  await page.goto(site);
  if (provider !== "OpenRouter") {
    await click("Nástroje Pro");
    await click("Poskytovatelé AI");
    await page.locator("article").filter({ has: page.getByRole("heading", { name: provider, exact: true }) })
      .getByRole("button", { name: "Vybrat model" }).click();
    await page.keyboard.press("Escape");
  }
  await click("Nástroje Pro");
  await click("Testy modelů");
  await click("Načíst modely zdarma");
  await page.getByLabel("Model", { exact: true }).selectOption(model);
  for (const task of tasks) {
    await page.getByLabel("Úloha").selectOption(task);
    const rows = page.locator(".studio article");
    const initial = await rows.count();
    await click("Spustit jeden test");
    await page.getByRole("dialog", { name: "Odeslat testovací data" }).getByRole("button", { name: "Spustit test", exact: true }).click();
    await expect(rows).toHaveCount(initial + 1, { timeout: 420000 });
    const row = rows.first();
    const [label, metrics, assessment] = await Promise.all([
      row.locator("strong").innerText(),
      row.locator("p").nth(0).innerText(),
      row.locator("p").nth(1).innerText(),
    ]);
    console.log(JSON.stringify({ provider, model, task, label, metrics, assessment, requests: usage.length }));
    if (/kvót|omezil počet|HTTP 429/i.test(assessment ?? "")) break;
  }
} finally {
  await browser.close();
}
