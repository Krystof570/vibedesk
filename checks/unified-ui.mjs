import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

const site = process.env.UI_SITE ?? "http://127.0.0.1:3068";
assert.match(site, /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/);
const directory = resolve(process.argv[2] ?? "test-results/unified-ui");
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
const results = [];
const consoleErrors = [];
const viewportList = [
  [1920, 1080],
  [1440, 900],
  [1280, 720],
  [768, 1024],
  [390, 844],
];
try {
  for (const [width, height] of viewportList) {
    for (const theme of ["svetly", "tmavy"]) {
      const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: "reduce",
      });
      page.on("pageerror", (e) =>
        consoleErrors.push({ width, theme, message: e.message }),
      );
      await page.route("**/api", (route) => {
        const { action } = route.request().postDataJSON();
        return route.fulfill({
          json:
            action === "models"
              ? [
                  {
                    id: "local/test:free",
                    name: "Ukázkový model",
                    free: true,
                    context_length: 32000,
                    pricing: { prompt: "0", completion: "0" },
                  },
                ]
              : {
                  ai: true,
                  auth: true,
                  paidEnabled: false,
                  version: "1.7.0-rc.1",
                },
        });
      });
      const click = (name) =>
        page
          .getByText(name, { exact: true })
          .filter({ visible: true })
          .first()
          .click();
      const aside = page.locator("aside").first();
      const nav = async (label) => {
        if (width < 900) {
          const chat = page.locator(".right header .mobile");
          if (await chat.isVisible()) await chat.click();
          if (!(await aside.isVisible()))
            await page.locator(".center > header > button").first().click();
        }
        const button =
          label === "Agent Studio"
            ? aside.locator("button.agentLink")
            : aside.getByRole("button", { name: label, exact: true });
        await button.click();
      };
      const leave = async () => {
        if (await page.getByRole("dialog").first().isVisible())
          await page.keyboard.press("Escape");
      };
      const capture = async (screen, visible) => {
        await expect(visible).toBeVisible();
        const layout = await page.evaluate(() => {
          const dialog = document
            .querySelector('[role="dialog"]')
            ?.getBoundingClientRect();
          return {
            overflow:
              Math.max(
                document.body.scrollWidth,
                document.documentElement.scrollWidth,
              ) - innerWidth,
            dialogOutside: Boolean(
              dialog &&
              (dialog.left < -1 ||
                dialog.right > innerWidth + 1 ||
                dialog.top < -1 ||
                dialog.bottom > innerHeight + 1),
            ),
          };
        });
        results.push({ width, height, theme, screen, ...layout });
        await page.screenshot({
          path: join(directory, width + "-" + theme + "-" + screen + ".png"),
          animations: "disabled",
          scale: "css",
        });
      };
      await page.goto(site);
      await page.locator("h1").waitFor();
      if (theme === "tmavy") await page.getByTitle("Změnit motiv").click();
      await capture("chat", page.locator(".box textarea"));
      const modal = page.getByRole("dialog").first();
      await nav("Nástroje Pro");
      await click("Vyzkoušet ukázkový projekt");
      await leave();
      await nav("Projekty");
      await capture("projekty", modal);
      await leave();
      for (const [label, screen, item, editor] of [
        ["Dokumenty", "dokumenty", "Podnikatelský plán", ".paper"],
        ["Tabulky", "tabulky", "Rozpočet", 'input[aria-label="A1"]'],
        ["Grafy", "grafy", "Přehled", "canvas"],
        ["Aplikace", "aplikace", "Výdaje", ".cm-editor"],
      ]) {
        await nav(label);
        await capture(screen + "-prehled", modal);
        await click(item);
        await leave();
        await capture(
          screen === "aplikace" ? "editor-kodu" : screen,
          page.locator(editor).first(),
        );
      }
      await click("Náhled");
      await expect(
        page
          .frameLocator('iframe[title="Živý náhled"]')
          .getByRole("heading", { name: "Výdaje" }),
      ).toBeVisible();
      await expect(page.locator('iframe[title="Živý náhled"]')).toHaveAttribute(
        "aria-busy",
        "false",
      );
      await capture("zivy-nahled", page.locator('iframe[title="Živý náhled"]'));
      await page.getByTitle("Verze", { exact: true }).click();
      await capture("verze-souboru", modal);
      await leave();
      await nav("Agent Studio");
      await capture("agent-studio", modal);
      await leave();
      await nav("GitHub");
      await capture("github", page.locator(".right"));
      await nav("Nastavení");
      await capture("nastaveni", modal);
      await leave();
      await nav("Historie");
      await capture("historie", modal);
      await leave();
      await nav("Nástroje Pro");
      await click("Znalosti");
      await capture("pamet", modal);
      await leave();
      await page.getByTitle("Free only", { exact: true }).click();
      await capture("modely", modal.getByPlaceholder("Hledat model"));
      await page.close();
      console.log(
        JSON.stringify({
          width,
          height,
          theme,
          screens: results.filter((r) => r.width === width && r.theme === theme)
            .length,
        }),
      );
    }
  }
} finally {
  await browser.close();
  await writeFile(
    join(directory, "layout.json"),
    JSON.stringify({ results, consoleErrors }, null, 2),
  );
}
assert.deepEqual(consoleErrors, []);
assert.deepEqual(
  results.filter((r) => r.overflow > 1 || r.dialogOutside),
  [],
);
