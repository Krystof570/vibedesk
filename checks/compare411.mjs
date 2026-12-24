import { chromium, expect } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

const [, , source, site = "http://127.0.0.1:3062"] = process.argv;
assert.match(site, /^http:\/\/127\.0\.0\.1:\d+$/);
const names = {
  html: "index.html",
  css: "style.css",
  js: "script.js",
  javascript: "script.js",
};
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
try {
  for (const id of ["A", "C"]) {
    const raw = await readFile(source + "/" + id + ".txt", "utf8");
    const files = Object.fromEntries(
      [...raw.matchAll(/^```(\w+)[^\n]*\n([\s\S]*?)^```/gm)]
        .filter((match) => Object.hasOwn(names, match[1]))
        .map(([, lang, value]) => [names[lang], strToU8(value)]),
    );
    if (!files["index.html"] && id === "A" && /<!doctype html>/i.test(raw))
      files["index.html"] = strToU8(raw);
    if (!files["index.html"]) {
      console.log(
        JSON.stringify({
          id,
          completeHtml: false,
          fileCount: Object.keys(files).length,
        }),
      );
      continue;
    }
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    page.setDefaultTimeout(9000);
    await page.route("**/*", (route) =>
      route
        .request()
        .url()
        .startsWith(site + "/")
        ? route.continue()
        : route.abort(),
    );
    page.on("dialog", (dialog) => dialog.dismiss());
    try {
      await page.goto(site);
      await page
        .locator("input[type=file]")
        .first()
        .setInputFiles({
          name: id + ".zip",
          mimeType: "application/zip",
          buffer: Buffer.from(zipSync(files)),
        });
      await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
      await page.keyboard.press("Escape");
      const click = (name) =>
        page
          .getByText(name, { exact: true })
          .filter({ visible: true })
          .first()
          .click();
      await click("Náhled");
      const iframe = page.locator('iframe[title="Živý náhled"]');
      await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
      await expect(iframe).toHaveAttribute("aria-busy", "false");
      await click("Maximalizovat náhled");
      const frame = iframe.contentFrame();
      const initial = await frame
        .locator("body")
        .evaluate((body) => body.innerText);
      const desktop = await frame.locator("body").evaluate((body) => ({
        brokenAnchors: [...body.querySelectorAll('a[href^="#"]')]
          .map((a) => a.getAttribute("href").slice(1))
          .filter((h) => h && !body.ownerDocument.getElementById(h)),
        forms: body.querySelectorAll("form").length,
        labelled: [...body.querySelectorAll("input:not([type=hidden])")].filter(
          (el) => el.labels?.length || el.hasAttribute("aria-label"),
        ).length,
        buttons: [...body.querySelectorAll("button")]
          .map((x) => x.textContent.trim())
          .slice(0, 16),
      }));
      let tested;
      if (id === "A") {
        const lang = frame.getByText(/^(English|EN)$/i).first();
        if (await lang.isVisible()) await lang.click();
        const languageChanged =
          initial !== (await frame.locator("body").innerText());
        for (const field of await frame
          .locator("input:is([type=text],[type=email],[type=tel],:not([type]))")
          .all()) {
          if (await field.isVisible())
            await field.fill(
              (await field.getAttribute("type")) === "email"
                ? "tester@example.invalid"
                : "123456789",
            );
        }
        const reserve = frame
          .getByRole("button", { name: /rezerv|reserve|book|odeslat|submit/i })
          .first();
        if (await reserve.isVisible()) await reserve.click();
        tested = {
          languageChanged,
          confirmation: await frame
            .getByText(
              /rezervace (byla |je )?(přijata|potvrzena|úspěšná)|reservation (was )?(confirmed|received)/i,
            )
            .first()
            .isVisible(),
        };
      } else {
        const add = frame
          .getByRole("button", { name: /přida|nový klient/i })
          .first();
        if (await add.isVisible()) await add.click();
        tested = {
          inputs: await frame.locator("input:visible").count(),
          editButtons: await frame
            .getByRole("button", { name: /uprav|edit/i })
            .count(),
          usesPrompt: /\bprompt\s*\(/.test(raw),
        };
      }
      if (process.env.AUDIT_SHOTS)
        await page.screenshot({
          path: process.env.AUDIT_SHOTS + "/" + id + ".png",
        });
      await page.setViewportSize({ width: 390, height: 844 });
      await iframe.evaluate((el) => (el.style.width = "360px"));
      const mobile = await frame
        .locator("html")
        .evaluate((el) => ({
          width: el.clientWidth,
          overflow: Math.max(0, el.scrollWidth - el.clientWidth),
        }));
      console.log(
        JSON.stringify({
          id,
          fileCount: Object.keys(files).length,
          desktop,
          tested,
          mobile,
        }),
      );
    } catch (error) {
      console.log(JSON.stringify({ id, error: error.message.split("\n")[0] }));
      process.exitCode = 1;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
