import { expect, test } from "@playwright/test";

test("Google login and password fallback are visible and approved accounts have separate projects", async ({ page }) => {
  let account = "";
  await page.route("**/api", (route) => {
    const input = route.request().postDataJSON();
    if (input.action === "googleLoginStart") return route.fulfill({ json: { url: "https://accounts.google.com/o/oauth2/v2/auth?state=mock" } });
    return route.fulfill({ json: {
      enabled: true, auth: !!account, ai: false, googleLogin: true, passwordLogin: true,
      ...(account ? { account } : {}),
    } });
  });
  await page.route("https://accounts.google.com/**", (route) => route.fulfill({
    contentType: "text/html; charset=utf-8", body: "<h1>Testovací obrazovka Google</h1>",
  }));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Přihlásit heslem" })).toBeVisible();
  await page.getByRole("button", { name: "Přihlásit přes Google" }).click();
  await expect(page.getByText("Testovací obrazovka Google")).toBeVisible();

  account = "1".repeat(64);
  await page.goto("/");
  await page.getByText("Dokument", { exact: true }).click();
  await page.locator(".paper").fill("Místní dokument pouze pro první účet.");
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");

  account = "2".repeat(64);
  await page.reload();
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await expect(page.locator(".paper")).toHaveCount(0);

  account = "1".repeat(64);
  await page.reload();
  await expect(page.locator(".paper")).toHaveValue("Místní dokument pouze pro první účet.");
});
