// Display unmodified model content only in VibeDesk's isolated preview. No account data.
import { chromium, expect } from "@playwright/test";
import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const [, , source = "live-output", site = "http://127.0.0.1:3062"] =
  process.argv;
assert.match(site, /^http:\/\/127\.0\.0\.1:\d+$/);
const output = process.env.AUDIT_SHOTS || "test-results";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
const read = (name) => readFile(source + "/" + name + ".txt", "utf8");
const blocks = (s) =>
  [...s.matchAll(/^```(\w+)[^\n]*\n([\s\S]*?)^```/gm)].map(
    ([, lang, value]) => [lang.toLowerCase(), value],
  );
const a = await read("A"),
  c = await read("C"),
  d = await read("D");
const html = blocks(a)[0]?.[1] ?? a;
const names = {
  html: "index.html",
  css: "style.css",
  js: "script.js",
  javascript: "script.js",
};
const crm = Object.fromEntries(
  blocks(c)
    .filter(([lang]) => Object.hasOwn(names, lang))
    .map(([lang, value]) => [names[lang], value]),
);
for (const [label, original] of [
  ["B", html],
  ["D2", d],
]) {
  const raw = await read(label);
  try {
    const edits = [JSON.parse(blocks(raw)[0]?.[1] ?? raw)].flat();
    console.log(
      label,
      edits.map(({ before, value }) => ({
        before,
        value,
        occurrences: original.split(before).length - 1,
      })),
    );
  } catch {
    console.log(label, "invalid JSON");
  }
}
try {
  for (const [name, files] of [
    ["A", { "index.html": html }],
    ["C", crm],
    ["D", null],
  ]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 940 },
    });
    page.setDefaultTimeout(16000);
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
    const shot = () => page.screenshot({ path: output + "/" + name + ".png" });
    try {
      await page.goto(site);
      if (files) {
        console.log(name, Object.keys(files));
        if (!files["index.html"]) continue;
        await page
          .locator("input[type=file]")
          .first()
          .setInputFiles({
            name: name + ".zip",
            mimeType: "application/zip",
            buffer: Buffer.from(
              zipSync(
                Object.fromEntries(
                  Object.entries(files).map(([k, v]) => [k, strToU8(v)]),
                ),
              ),
            ),
          });
        await expect(
          page.getByRole("dialog", { name: "Kontext" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
        await click("Náhled");
        const iframe = page.locator('iframe[title="Živý náhled"]');
        await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
        await expect(iframe).toHaveAttribute("aria-busy", "false", {
          timeout: 12000,
        });
        const frame = iframe.contentFrame();
        await click("Maximalizovat náhled");
        await expect(frame.locator("body")).toBeVisible();
        await shot();
        if (await frame.locator("#language-switch-en").count()) {
          await frame.locator("#language-switch-en").click();
          console.log(
            "EN",
            await frame.locator(".price").innerText(),
            await frame.locator(".demo-reservation button").innerText(),
            "section targets",
            await frame.locator("#services,#team,#contact").count(),
          );
          await frame.locator("#name").fill("Test");
          await frame.locator("#phone").fill("000");
          await frame.locator(".demo-reservation button").click();
          console.log("After booking", await frame.locator("body").innerText());
          await page.screenshot({ path: output + "/jazyk.png" });
        }
        if (await frame.locator("#addClient").count()) {
          await frame.locator("#addClient").click();
          await frame.locator("#filter").fill("Test");
          await frame.locator("#filter").fill("");
          console.log(
            "Rows after clicking and clearing filter",
            await frame.locator("#clients li").count(),
          );
        }
        console.log(
          name,
          await frame
            .locator("button,select,input,textarea")
            .evaluateAll((nodes) =>
              nodes.map((x) => [x.tagName, x.id, x.innerText.slice(0, 40)]),
            ),
        );
      } else {
        await click("Dokument");
        await page.locator(".paper").fill(d);
        await expect(page.locator("footer")).toContainText("Uloženo lokálně");
        await page.reload();
        await expect(page.locator(".paper")).toHaveValue(d);
        await click("Náhled");
        await shot();
        const ready = page.waitForEvent("download");
        await click("DOCX");
        const xml = strFromU8(
          unzipSync(await readFile(await (await ready).path()))[
            "word/document.xml"
          ],
        );
        console.log(
          "DOCX",
          xml.length,
          "table",
          xml.includes("<w:tbl>"),
          "name",
          xml.includes("Javor"),
        );
      }
    } catch (e) {
      console.error(name, e.message.slice(0, 420));
      await shot();
      process.exitCode = 1;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
