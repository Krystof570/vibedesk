import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

const site = process.argv[2] ?? "http://127.0.0.1:3062";
assert.match(site, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({
  executablePath:
    process.env.VIBEDESK_CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
  });
  let calls = 0;
  let errors = 0;
  page.on("pageerror", () => errors++);
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api") calls++;
  });
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  const sample = async () => {
    const { metrics } = await session.send("Performance.getMetrics");
    return Object.fromEntries(metrics.map(({ name, value }) => [name, value]));
  };
  await page.goto(site);
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await wait(3000);
  const initial = await sample();
  const startup = calls;
  await wait(60000);
  const end = await sample();
  const delta = (key) => Math.round(1000 * (end[key] - initial[key]));
  console.log(
    JSON.stringify(
      {
        durationMs: delta("Timestamp"),
        taskMs: delta("TaskDuration"),
        scriptMs: delta("ScriptDuration"),
        layouts: end.LayoutCount - initial.LayoutCount,
        listeners: [initial.JSEventListeners, end.JSEventListeners],
        startupCalls: startup,
        idleCalls: calls - startup,
        errors,
      },
      null,
      2,
    ),
  );
  assert.equal(errors, 0);
} finally {
  await browser.close();
}
