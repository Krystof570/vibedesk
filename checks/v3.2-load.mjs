import { existsSync } from "node:fs";
import { chromium } from "@playwright/test";

const url = new URL(process.argv[2] ?? "http://127.0.0.1:3062");
if (
  url.protocol !== "http:" ||
  !["127.0.0.1", "localhost"].includes(url.hostname)
)
  throw Error("Měření vyžaduje místní sestavený VibeDesk.");

const browser = await chromium.launch({
  executablePath: [process.env.VIBEDESK_CHROMIUM, "/usr/bin/chromium"].find(
    (path) => path && existsSync(path),
  ),
});
const runs = [];
try {
  for (let i = 0; i < 8; i++) {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 768 },
    });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await page.goto(url.href, { waitUntil: "load" });
      await page
        .getByRole("heading", { name: "S čím ti dnes pomůžu?" })
        .waitFor();
      const data = await page.evaluate(() => {
        const scripts = performance
          .getEntriesByType("resource")
          .filter((entry) => new URL(entry.name).pathname.endsWith(".js"));
        return {
          readyMs: Math.round(performance.now()),
          scripts: scripts.length,
          jsBytes: scripts.reduce(
            (sum, entry) => sum + entry.encodedBodySize,
            0,
          ),
        };
      });
      if (errors.length) throw Error(errors.join("\n"));
      if (!data.jsBytes)
        throw Error("Prohlížeč nezaznamenal přenesený JavaScript.");
      if (i > 0) runs.push(data);
      if (i === 0 && process.env.VIBEDESK_LOAD_SHOT) {
        await page.screenshot({
          path: process.env.VIBEDESK_LOAD_SHOT + "-desktop.png",
        });
        await page.setViewportSize({ width: 360, height: 800 });
        await page.screenshot({
          path: process.env.VIBEDESK_LOAD_SHOT + "-mobile.png",
        });
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
const median = (key) => runs.map((run) => run[key]).sort((a, b) => a - b)[3];
console.log(
  JSON.stringify(
    {
      browser: browser.version(),
      samples: runs.length,
      medianReadyMs: median("readyMs"),
      scripts: median("scripts"),
      jsBytes: median("jsBytes"),
      runs,
    },
    null,
    2,
  ),
);
