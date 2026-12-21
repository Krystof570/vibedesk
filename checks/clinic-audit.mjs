import { chromium, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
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
  if (process.env.ENGINE_REPAIR) {
    await page.locator(".model").click();
    await page.getByPlaceholder("Hledat model").fill(process.env.ENGINE_MODEL || "nvidia/nemotron-3.5-lightning:free");
    await page.getByRole("dialog").locator(".row button.grow").first().click();
    await page.getByLabel("Pracovní režim").selectOption("EDIT");
    await page.locator(".box textarea").fill(
      "Oprav potvrzení kontaktního formuláře. Po platném vyplnění a odeslání má být skutečně vidět. Zachovej lokální ukázku bez sítě, ostatní funkce a všechny ostatní stránky.",
    );
    page.on("request", (request) => {
      if (!request.url().endsWith("/api") || request.method() !== "POST") return;
      const body = request.postDataJSON();
      if (body.action === "chat") {
        assert.equal(body.paid, false);
        console.log(JSON.stringify({ repairModel: body.model, requested: true }));
      }
    });
    await page.getByTitle("Odeslat", { exact: true }).click();
    const permission = page.getByRole("dialog", { name: "Odeslat zadání k AI" });
    await permission.getByRole("button", { name: "Odeslat k AI", exact: true }).click();
    const result = page.locator("section.assistant").last();
    const proposal = result.getByText("Zkontrolovat změnu", { exact: true });
    const failure = result.getByText("Nedokončená odpověď", { exact: true });
    await proposal.or(failure).first().waitFor({ timeout: 290000 });
    if (await failure.isVisible()) throw Error(await result.getByRole("alert").innerText());
    await proposal.click();
    await page.getByRole("dialog", { name: "Návrh změny" }).getByRole("button", { name: "Přijmout", exact: true }).click();
  }
  await page.getByText("Náhled", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Ukládat data náhledu" }).check();
  const iframe = page.locator('iframe[title="Živý náhled"]');
  const frame = iframe.contentFrame();
  if (process.env.ENGINE_AUDIT_SHOT) {
    await page.getByRole("button", { name: "Maximalizovat náhled", exact: true }).click();
    await expect(iframe).toHaveAttribute("aria-busy", "false");
    await iframe.screenshot({ path: process.env.ENGINE_AUDIT_SHOT });
    await page.getByRole("button", { name: "Zavřít maximalizaci", exact: true }).click();
  }
  const run = async (label, check) => {
    try { await check(); console.log(JSON.stringify({ label, ok: true })); return true; }
    catch (error) { console.log(JSON.stringify({ label, ok: false, error: error.message.split("\n")[0] })); return false; }
  };
  if (process.env.ENGINE_CLINIC_FOLLOWUPS === "1") {
    const chooser = page.getByLabel("Stránka náhledu");
    const priceWorks = await run("ceník zobrazuje preventivní konzultaci za 800 Kč", async () => {
      await chooser.selectOption("cenik.html");
      const row = frame.getByRole("row").filter({ hasText: "Preventivní konzultace" });
      await expect(row.getByRole("cell", { name: "800 Kč", exact: true })).toBeVisible();
    });
    const teamWorks = await run("nová karta týmu se překládá z češtiny do angličtiny", async () => {
      await chooser.selectOption("tym.html");
      const role = frame.locator('[data-lang-cs="Fyzioterapeutka"][data-lang-en="Physiotherapist"]');
      await expect(frame.getByRole("heading", { name: "Monika Rákosová" })).toBeVisible();
      await expect(role).toHaveText("Fyzioterapeutka");
      await frame.locator("#lang-toggle").click();
      await expect(role).toHaveText("Physiotherapist");
      await frame.locator("#lang-toggle").click();
      await expect(role).toHaveText("Fyzioterapeutka");
    });
    if (!priceWorks || !teamWorks) process.exitCode = 1;
    await chooser.selectOption("index.html");
  }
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
  const formWorks = await run("platný formulář zobrazí místní potvrzení", async () => {
    const form = frame.locator("form").first();
    await form.locator('input[required]:not([type="email"])').first().fill("Fiktivní uživatel");
    await form.locator('input[type="email"]').fill("fiktivni@example.invalid");
    await form.locator("textarea").fill("Fiktivní žádost o informace.");
    await form.getByRole("button").last().click();
    await expect(frame.getByText(/nikam neodesílá|nikam neodesíláme|no data.{0,30}sent/i).last()).toBeVisible();
  });
  if (formWorks && process.env.ENGINE_REPAIR_ZIP) {
    const download = page.waitForEvent("download");
    await page.getByText("ZIP", { exact: true }).click();
    await writeFile(process.env.ENGINE_REPAIR_ZIP, await readFile(await (await download).path()), { mode: 0o600 });
  }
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
