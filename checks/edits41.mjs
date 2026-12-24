// Wrap the model's replacements in local revision metadata. Never rewrite a model-supplied fragment.
import { chromium, expect } from "@playwright/test";
import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const [, , source, recovery, site = "http://127.0.0.1:3062"] = process.argv;
assert.match(site, /^http:\/\/127\.0\.0\.1:\d+$/);
const output = process.env.AUDIT_SHOTS || "test-results";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
const read = async (folder, name) =>
  (await readFile(folder + "/" + name + ".txt", "utf8")).replace(
    /^```\w*\r?\n([\s\S]*)\r?\n```\s*$/,
    "$1",
  );
try {
  for (const app of [true, false]) {
    const key = app ? "B" : "D";
    const page = await browser.newPage({
      viewport: { width: 1440, height: 940 },
    });
    page.setDefaultTimeout(10000);
    await page.route("**/*", (route) =>
      route
        .request()
        .url()
        .startsWith(site + "/")
        ? route.continue()
        : route.abort(),
    );
    const click = (text) =>
      page
        .getByText(text, { exact: true })
        .filter({ visible: true })
        .first()
        .click();
    const shot = (name) =>
      page.screenshot({ path: output + "/" + key + "-" + name + ".png" });
    const original = await read(source, app ? "A" : "D");
    try {
      await page.goto(site);
      if (app) {
        await page
          .locator("input[type=file]")
          .first()
          .setInputFiles({
            name: "Javor.zip",
            mimeType: "application/zip",
            buffer: Buffer.from(zipSync({ "index.html": strToU8(original) })),
          });
        await expect(
          page.getByRole("dialog", { name: "Kontext" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
      } else {
        await click("Dokument");
        await page.locator(".paper").fill(original);
      }
      await expect(page.locator("footer")).toContainText("Uloženo lokálně");
      async function inspect() {
        if (!app) return page.locator(".paper").inputValue();
        const ready = page.waitForEvent("download");
        await click("ZIP");
        const files = unzipSync(await readFile(await (await ready).path()));
        return strFromU8(files["index.html"]);
      }
      assert.equal(await inspect(), original);
      for (const action of ["Nejednoznačné", "Odmítnout", "Přijmout"]) {
        const first = action === "Nejednoznačné";
        if (!first && !recovery) break;
        const answer = JSON.parse(
          await read(
            first ? source : recovery,
            first ? (app ? "B" : "D2") : key + "3",
          ),
        );
        await click("Nastavení");
        await click("Správa AI");
        await click("Práce s externí AI");
        await page
          .getByLabel("Zadání", { exact: true })
          .fill(app ? "Uprav cenu a název v nadpisu" : "Změň datum ve větě");
        const select = page.getByLabel("Cíl změny");
        await select.selectOption({ index: 1 });
        const id = await select.inputValue();
        const rev = Number(
          (await select.locator("option:checked").innerText()).match(
            /revize (\d+)/,
          )[1],
        );
        await page
          .getByLabel(app ? "index.html" : "Text dokumentu", { exact: true })
          .check();
        const op = app
          ? {
              type: "replaceBatch",
              id,
              rev,
              edits: answer.map((e) => ({ ...e, path: "index.html" })),
            }
          : { type: "replace", id, rev, ...answer };
        await page
          .getByLabel("Odpověď AI ve formátu JSON")
          .fill(JSON.stringify(op));
        await click("Zobrazit rozdíly");
        if (first) {
          await expect(
            page.getByText(/Nejednoznačný|není jednoznačný/).first(),
          ).toBeVisible();
          await shot("odmitnuto");
          await page.keyboard.press("Escape");
        } else {
          await expect(
            page.getByRole("dialog", { name: "Návrh změny" }),
          ).toBeVisible();
          await shot("diff");
          await click(action);
        }
        let after = await inspect();
        if (action === "Přijmout") {
          const expected = app
            ? original
                .replace("Javor</h1>", "Javor Plus</h1>")
                .replace("900 Kč</div>", "800 Kč</div>")
            : original.replace("proběhne 12.", "proběhne 19.");
          assert.equal(after, expected);
          await page.getByTitle("Zpět", { exact: true }).click();
          after = await inspect();
        }
        assert.equal(after, original);
        console.log(key, action, "restored original OK");
      }
    } catch (e) {
      console.error(key, e.message.slice(0, 320));
      await shot("chyba");
      process.exitCode = 1;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
