import { test as base, expect } from "@playwright/test";

export const test = base.extend({
  page: async ({ page }, use) => {
    for (const [title, button] of [
      ["Odeslat zadání k AI", "Odeslat k AI"],
      ["Spustit automatické kroky", "Spustit"],
      ["Obnovit výběr", "Obnovit"],
      ["Obnovit zálohu", "Obnovit"],
    ]) {
      const dialog = page.getByRole("dialog", { name: title, exact: true });
      await page.addLocatorHandler(dialog, async () => {
        await dialog.getByRole("button", { name: button, exact: true }).click();
      });
    }
    await use(page);
  },
});
export { expect };
