import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

const site = process.env.UI_SITE ?? "http://127.0.0.1:3069";
assert.match(site, /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/);
const turns = Number(process.env.CHAT_TURNS ?? 32);
const pause = Number(process.env.CHAT_PAUSE_MS ?? 0);
assert(Number.isInteger(turns) && turns > 0 && turns <= 120);
assert(Number.isInteger(pause) && pause >= 0 && pause <= 60_000);
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  await page.addInitScript(() => {
    const handles = new Set();
    const begin = window.setInterval.bind(window);
    const end = window.clearInterval.bind(window);
    window.setInterval = (...args) => {
      const handle = begin(...args);
      handles.add(handle);
      return handle;
    };
    window.clearInterval = (handle) => {
      handles.delete(handle);
      end(handle);
    };
    window.vibeTestActiveIntervals = () => handles.size;
  });
  const activeIntervals = () =>
    page.evaluate(() => window.vibeTestActiveIntervals());
  const errors = [];
  const inputWindows = [];
  const started = Date.now();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api", (route) => {
    const { action, messages, paid } = route.request().postDataJSON();
    if (action === "models") return route.fulfill({ json: [] });
    if (action !== "chat")
      return route.fulfill({ json: { ai: true, auth: true } });
    assert.equal(paid, false);
    inputWindows.push(messages.length);
    const sequence = inputWindows.length;
    const content = [
      "Odpověď číslo " + sequence + "\n\n",
      "Fiktivní záznam průběhu konverzace se ukládá do samostatné místní historie. ".repeat(
        18,
      ),
    ].join("");
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [{ delta: { content }, finish_reason: "stop" }],
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const memory = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    const { metrics } = await cdp.send("Performance.getMetrics");
    return Object.fromEntries(
      metrics
        .filter(({ name }) =>
          ["JSHeapUsedSize", "Nodes", "Documents", "JSEventListeners"].includes(
            name,
          ),
        )
        .map(({ name, value }) => [name, value]),
    );
  };
  await page.goto(site);
  await page.locator(".box textarea").waitFor();
  const memoryBefore = await memory();
  const initialIntervals = await activeIntervals();
  const answers = page.locator("section.assistant");
  for (let turn = 1; turn <= turns; turn++) {
    await page
      .locator(".box textarea")
      .fill("Neškodný testovací dotaz číslo " + turn + ".");
    await page.getByTitle("Odeslat", { exact: true }).click();
    await expect(answers.last()).toContainText("Odpověď číslo " + turn);
    await expect(page.getByTitle("Odeslat", { exact: true })).toBeVisible();
    if (pause && turn < turns) {
      if (turn % 10 === 0)
        console.log(
          JSON.stringify({
            turns: turn,
            elapsedMs: Date.now() - started,
            memory: await memory(),
            activeIntervals: await activeIntervals(),
          }),
        );
      await wait(pause);
    }
  }
  await expect(answers).toHaveCount(turns);
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.locator(".feed").evaluate((feed) => {
    feed.scrollTop = 0;
  });
  const jump = page.getByRole("button", { name: "Přejít na konec" });
  await expect(jump).toBeVisible();
  await jump.click();
  await expect(jump).toHaveCount(0);
  const memoryAfter = await memory();
  await expect.poll(activeIntervals).toBe(initialIntervals);
  await page.reload();
  await expect(answers).toHaveCount(turns);
  await expect(answers.first()).toContainText("Odpověď číslo 1");
  await expect(answers.last()).toContainText("Odpověď číslo " + turns);
  assert.equal(inputWindows.length, turns);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      passed: true,
      turns,
      calls: inputWindows.length,
      lastMessagesSent: inputWindows.at(-1),
      initialIntervals,
      finalIntervals: await activeIntervals(),
      memoryBefore,
      memoryAfter,
      elapsedMs: Date.now() - started,
    }),
  );
} finally {
  await browser.close();
}
