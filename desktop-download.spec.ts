import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
const distribution = JSON.parse(readFileSync(new URL("./desktop/distribution.json", import.meta.url), "utf8"));

test("the web app offers actual release metadata and handles unavailable installers", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Nastavení", { exact: true }).click();
  await page.getByRole("link", { name: "Stáhnout VibeDesk Desktop" }).click();
  await expect(page.getByRole("heading", { name: "VibeDesk Desktop" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Windows 10 a 11/ })).toBeVisible();
  const published = distribution.windows as null | { name: string; sha256: string };
  const download = page.getByRole("link", { name: "Stáhnout instalační soubor" });
  if (published) {
    await expect(download).toHaveAttribute("href", "https://github.com/Krystof570/vibedesk/releases/download/" +
      encodeURIComponent(distribution.release) + "/" + encodeURIComponent(published.name));
    await expect(page.getByText(published.sha256, { exact: true })).toBeVisible();
    await expect(page.getByText(/nemá digitální podpis/)).toBeVisible();
  } else {
    await expect(download).toHaveCount(0);
    await expect(page.getByText(/instalační soubor pro tuto verzi zatím není/)).toBeVisible();
  }
  await page.getByRole("link", { name: "Zpět do VibeDesku" }).click();
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
});
