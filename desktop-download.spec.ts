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
    const portable = distribution.portable as null | { name: string; sha256: string };
    const portableLink = page.getByRole("link", { name: "Stáhnout přenosnou verzi" });
    if (portable) {
      await expect(portableLink).toHaveAttribute("href", "https://github.com/Krystof570/vibedesk/releases/download/" +
        encodeURIComponent(distribution.release) + "/" + encodeURIComponent(portable.name));
      await expect(page.getByText(portable.sha256, { exact: true })).toBeVisible();
      expect(portable.sha256).not.toEqual(published.sha256);
    } else {
      await expect(portableLink).toHaveCount(0);
    }
    await expect(page.getByText(/nemá digitální podpis/)).toBeVisible();
  } else {
    await expect(download).toHaveCount(0);
    await expect(page.getByText(/instalační soubor pro tuto verzi zatím není/)).toBeVisible();
  }
  await page.getByRole("link", { name: "Zpět do VibeDesku" }).click();
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
});

test("both installers and checksums are reachable by vertical scrolling on mobile and desktop", async ({ page }) => {
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: 768 });
    await page.goto("/desktop");
    await page.evaluate(() => document.fonts.ready);
    const content = page.locator("main.desktopDownload");
    const sizes = await content.evaluate((main) => [main.scrollWidth, main.clientWidth]);
    expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
    for (const asset of [distribution.windows, distribution.portable].filter(Boolean)) {
      const link = page.locator('a[href$="/' + asset.name + '"]');
      const hash = page.getByText(asset.sha256, { exact: true });
      for (const element of [link, hash]) {
        await element.evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - 100));
        await expect(element).toBeInViewport({ ratio: 0.99 });
      }
      await link.click({ trial: true });
    }
  }
});
