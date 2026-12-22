// Kontrola hotového webu v Chromium na počítači i mobilu, bez sítě.
// node checks/web-quality.mjs <složka s webem> [výstupní složka]
import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { webAudit } from "../web-audit.ts";

const views = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

export async function checkSite(dir, out = path.join(dir, "kontrola")) {
  const root = path.resolve(dir);
  const files = {};
  for (const name of await readdir(root, { recursive: true }))
    if (/\.(html|css|js)$/i.test(name) && !name.startsWith("kontrola"))
      files[name.replaceAll("\\", "/")] = await readFile(path.join(root, name), "utf8");
  const pages = Object.keys(files).filter((name) => /\.html$/i.test(name));
  if (!pages.length) throw Error("Ve složce není žádné HTML: " + root);
  await mkdir(out, { recursive: true });
  const findings = webAudit(files).map((f) => f.path + " · " + f.detail);
  const browser = await chromium.launch({
    executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined,
  });
  try {
    for (const [view, viewport] of Object.entries(views)) {
      const context = await browser.newContext({ viewport });
      await context.route(/^https?:/, (route) => route.abort());
      for (const name of pages) {
        const page = await context.newPage();
        const add = (detail) => findings.push(name + " (" + view + ") · " + detail);
        page.on("pageerror", (error) => add("Chyba skriptu: " + error.message.slice(0, 200)));
        const url = pathToFileURL(path.join(root, name)).href;
        await page.goto(url);
        await page.screenshot({ path: path.join(out, name.replace(/[\/.]/g, "-") + "-" + view + ".png"), fullPage: true });
        const layout = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const broken = [...document.images].filter((i) => !i.naturalWidth).length;
          const rgb = (v) => v.match(/[\d.]+/g)?.map(Number);
          const lum = (c) => c.slice(0, 3).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
            .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
          let low = 0;
          for (const el of document.querySelectorAll("body *")) {
            if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !el.checkVisibility()) continue;
            const style = getComputedStyle(el);
            let back = [255, 255, 255];
            for (let p = el; p; p = p.parentElement) {
              const s = getComputedStyle(p);
              if (s.backgroundImage !== "none") { back = null; break; }
              const c = rgb(s.backgroundColor);
              if (c && (c[3] ?? 1) === 1) { back = c; break; }
            }
            const ink = rgb(style.color);
            if (!back || !ink || !style.color.startsWith("rgb")) continue;
            const [a, b] = [lum(ink), lum(back)].sort((x, y) => y - x);
            const large = parseFloat(style.fontSize) >= 24;
            if ((a + 0.05) / (b + 0.05) < (large ? 3 : 4.5)) low++;
          }
          return { overflow, broken, low };
        });
        if (layout.overflow > 1) add("Vodorovné přetečení " + layout.overflow + " px");
        if (layout.broken) add("Nenačtené obrázky: " + layout.broken);
        if (layout.low) add("Texty s nízkým kontrastem: " + layout.low);
        // Každé viditelné tlačítko mimo formulář musí po kliknutí něco změnit.
        const count = await page.locator("button").count();
        for (let i = 0; i < Math.min(count, 25); i++) {
          await page.goto(url);
          const button = page.locator("button").nth(i);
          if (!(await button.isVisible()) || !(await button.isEnabled()) || (await button.evaluate((b) => !!b.form))) continue;
          const state = () => page.evaluate(() => document.documentElement.outerHTML + JSON.stringify([scrollY, location.href, Object.entries(localStorage)]) +
            [...document.querySelectorAll("input,select,textarea")].map((e) => e.value + e.checked).join());
          const before = await state();
          const label = (await button.innerText()).slice(0, 40);
          await button.click({ timeout: 2000 }).catch(() => add("Na tlačítko nelze kliknout: " + label));
          await page.waitForTimeout(150);
          // Už aktivní filtr nebo záložka se opětovným kliknutím nemění.
          if (before === (await state()) && !(await button.evaluate((b) => b.matches('[aria-pressed=true],[aria-selected=true],[aria-current],.active'))))
            add("Tlačítko bez viditelné reakce: " + label);
        }
        await page.close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  const report = { pages, findings: [...new Set(findings)] };
  await writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2));
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw Error("Použití: node checks/web-quality.mjs <složka> [výstup]");
  const report = await checkSite(process.argv[2], process.argv[3]);
  console.log(report.findings.join("\n") || "Bez nálezů.");
  console.log(report.pages.length + " stránek, " + report.findings.length + " nálezů.");
}
