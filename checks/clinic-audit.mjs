import { chromium, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const site = new URL(process.env.ENGINE_SITE || "http://127.0.0.1:3080").origin;
assert.match(site, /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/);
const zip = await readFile(process.argv[2]);
const auth = await fetch(site + "/api", {
  method: "POST",
  headers: { Origin: site, "Content-Type": "application/json" },
  body: JSON.stringify({ action: "login", password: process.env.DESK_PASSWORD }),
});
assert.equal(auth.status, 200);
const browser = await chromium.launch({ executablePath: "/usr/bin/chromium" });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  await context.addCookies([{
    name: "desk", value: auth.headers.get("set-cookie").split(";")[0].split("=")[1],
    url: site, httpOnly: true, sameSite: "Strict",
  }]);
  const page = await context.newPage();
  await page.goto(site);
  await page.locator('input[type="file"]').setInputFiles({
    name: "Studio Pramen – generovaný výstup.zip", mimeType: "application/zip", buffer: zip,
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("Náhled", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Ukládat data náhledu" }).check();
  const iframe = page.locator('iframe[title="Živý náhled"]');
  const frame = iframe.contentFrame();
  const run = async (label, check) => {
    try { await check(); console.log(JSON.stringify({ label, ok: true })); }
    catch (error) { console.log(JSON.stringify({ label, ok: false, error: error.message.split("\n")[0] })); }
  };
  await run("anglická navigace na úvodní stránce", async () => {
    const link = frame.getByRole("link", { name: "Služby", exact: true }).first();
    await expect(link).toBeVisible();
    await frame.locator("#lang-toggle").click();
    await expect(frame.locator("html")).toHaveAttribute("lang", "en");
    await expect(frame.getByRole("link", { name: "Services", exact: true }).first()).toBeVisible();
  });
  await page.getByLabel("Stránka náhledu").selectOption("kontakt.html");
  await run("jazyk přetrvá na kontaktní stránce a formulář je lokalizovaný", async () => {
    await expect(frame.locator("html")).toHaveAttribute("lang", "en");
    await expect(frame.getByRole("heading", { level: 1 })).toHaveText(/contact/i);
  });
  await run("platný formulář zobrazí místní potvrzení", async () => {
    const form = frame.locator("form").first();
    await form.locator('input[required]:not([type="email"])').first().fill("Fiktivní uživatel");
    await form.locator('input[type="email"]').fill("fiktivni@example.invalid");
    await form.locator("textarea").fill("Fiktivní žádost o informace.");
    await form.getByRole("button").last().click();
    await expect(frame.getByText(/nikam neodesílá|nikam neodesíláme|no data.{0,30}sent/i).last()).toBeVisible();
  });
  await page.getByLabel("Stránka náhledu").selectOption("index.html");
  await page.getByLabel("Šířka živého náhledu").selectOption("375px");
  await run("mobilní menu při aktivaci mění stav", async () => {
    const button = frame.locator("#mobile-menu-toggle");
    await expect(button).toBeVisible();
    const previous = await button.getAttribute("aria-expanded");
    await button.focus();
    await button.press("Enter");
    await expect(button).toHaveAttribute("aria-expanded", previous === "true" ? "false" : "true");
  });
  await run("izolace a mobilní horizontální rozměr", async () => {
    await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
    assert(await frame.locator("html").evaluate((root) => root.scrollWidth <= root.clientWidth + 2));
  });
} finally { await browser.close(); }
