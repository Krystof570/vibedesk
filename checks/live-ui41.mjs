import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
export async function localChat(origin, password) {
  const browser = await chromium.launch({
    executablePath: ["/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) =>
      existsSync(p),
    ),
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(20000);
  const calls = [];
  await page.route("**/*", (route) => {
    const req = route.request();
    if (!req.url().startsWith(origin + "/")) return route.abort();
    if (req.url() === origin + "/api" && req.method() === "POST") {
      const b = req.postDataJSON();
      if (b.action === "chat") {
        if (
          b.provider !== "LlamaCpp" ||
          b.model !== "qwen-coder-local" ||
          b.paid
        )
          return route.abort();
        calls.push(b.model);
      }
    }
    return route.continue();
  });
  const clickSend = async (text) => {
    await page.locator(".box textarea").fill(text);
    await page.getByTitle("Odeslat", { exact: true }).click();
    const accept = page.getByRole("button", {
      name: "Odeslat k AI",
      exact: true,
    });
    await accept.click();
  };
  try {
    await page.goto(origin);
    await page.getByPlaceholder("Heslo").fill(password);
    await page.getByText("Přihlásit se", { exact: true }).click();
    await page.getByTitle("Free only").click();
    await page.getByLabel("Směrování").selectOption("Local");
    await page.keyboard.press("Escape");
    await page.getByLabel("Pracovní režim").selectOption("ASK");
    await clickSend(
      "Piš postupně 30 českých vět o správě kontaktů. Začni slovy Správa kontaktů.",
    );
    await expect.poll(() => calls.length, { timeout: 20000 }).toBe(1);
    const stop = page.getByTitle("Zastavit", { exact: true });
    await stop.waitFor();
    await page
      .locator(".meta span")
      .filter({ hasText: /[0-9]{2,} znaků/ })
      .first()
      .waitFor({ timeout: 38000 })
      .catch(() => {});
    await stop.click();
    await page
      .getByText("Zobrazit zdroj", { exact: true })
      .first()
      .click({ timeout: 3000 })
      .catch(() => {});
    await page.getByTitle("Odeslat", { exact: true }).waitFor();
    await expect(page.locator("footer")).toContainText("Uloženo lokálně");
    await page.screenshot({ path: "live-output/stop.png" });
    await page.reload();
    await page.getByLabel("Pracovní režim").selectOption("ASK");
    await clickSend(
      "Předchozí výpis byl úmyslně zastaven. Odpověz jediným slovem JAVOR a nic nepřidávej.",
    );
    await expect.poll(() => calls.length, { timeout: 30000 }).toBe(2);
    await page
      .getByTitle("Odeslat", { exact: true })
      .waitFor({ timeout: 150000 });
    await page.screenshot({ path: "live-output/answer.png" });
    await expect(page.getByText(/^JAVOR[.!]?$/i).first()).toBeVisible();
    await expect(page.locator("footer")).toContainText("Uloženo lokálně");
    await page.reload();
    await expect(page.getByText(/^JAVOR[.!]?$/i).first()).toBeVisible();
    assert.equal(calls.length, 2);
    console.log("Local UI stop, new response and persistence OK", calls.length);
  } catch (error) {
    if (!(await page.locator("input[type=password]").count()))
      await page.screenshot({ path: "live-output/ui-error.png" });
    throw Error(
      "Local chat UI " + error.name + " after " + calls.length + " requests.",
    );
  } finally {
    await browser.close();
  }
}
