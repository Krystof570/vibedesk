import { chromium, expect } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";

const archive = process.argv[2] ?? new URL(
  "../docs/v2.1/studio-pramen/po-benchmarku.zip",
  import.meta.url,
);
const files = unzipSync(await readFile(archive));
const host = "https://studio-pramen.test";
const types = { html: "text/html", css: "text/css", js: "text/javascript" };
const browser = await chromium.launch({
  executablePath: [process.env.VIBEDESK_CHROMIUM, "/usr/bin/chromium"].find(
    (path) => path && existsSync(path),
  ),
});

let failed = 0;
async function check(name, run) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(5000);
  try {
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== host || route.request().method() !== "GET") return route.abort();
      const path = decodeURIComponent(url.pathname.slice(1));
      const type = types[path.split(".").at(-1)];
      if (!type || !Object.hasOwn(files, path)) return route.fulfill({ status: 404 });
      await route.fulfill({
        contentType: type + "; charset=utf-8",
        body: strFromU8(files[path]),
      });
    });
    await run(page, expect.configure({ timeout: 5000 }));
    console.log("OK " + name);
  } catch (error) {
    failed++;
    console.error("CHYBA " + name + "\n" + error.message);
  } finally {
    await page.close();
  }
}

try {
  await check("Přepnutí jazyka navigace a kontaktu, zachování jazyka po přechodu", async (page, verify) => {
    await page.goto(host + "/index.html");
    await page.locator("#lang-toggle").click();
    await verify(page.locator("html")).toHaveAttribute("lang", "en");
    await page.locator("#mobile-menu-toggle").click();
    const contact = page.locator('#main-nav a[href="kontakt.html"]');
    await verify(contact).toHaveText("Contact");
    await contact.click();
    await verify(page.locator("html")).toHaveAttribute("lang", "en");
    await verify(page.locator('label[for="zprava-input"]')).toContainText("Message");
    await page.locator("#lang-toggle").click();
    await verify(page.locator("html")).toHaveAttribute("lang", "cs");
    await verify(page.locator('label[for="zprava-input"]')).toContainText("Zpráva");
  });

  await check("Viditelné místní potvrzení kontaktního formuláře", async (page, verify) => {
    await page.goto(host + "/kontakt.html");
    const confirmation = page.locator("#form-confirmation");
    await verify(confirmation).toBeHidden();
    await page.locator("#jmeno-input").fill("Test Studio Pramen");
    await page.locator("#email-input").fill("test@example.invalid");
    await page.locator("#zprava-input").fill("Fiktivní kontrola formuláře.");
    await page.locator("#submit-btn").click();
    await verify(confirmation).toBeVisible();
    await verify(confirmation).toContainText("Děkujeme");
    await verify(page).toHaveURL(host + "/kontakt.html");
  });

  await check("Vykreslené pozadí hlavní sekce na mobilu", async (page, verify) => {
    await page.goto(host + "/index.html");
    await verify(page.locator(".hero")).toBeVisible();
    await verify(page.locator(".hero")).toHaveCSS("background-color", "rgb(16, 104, 103)");
    await verify(page.locator(".hero")).toHaveCSS("background-image", "none");
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    verify(fits).toBe(true);
  });
} finally {
  await browser.close();
}

console.log(`Studio Pramen: ${3 - failed}/3 ověřených scénářů.`);
process.exitCode = failed ? 1 : 0;
