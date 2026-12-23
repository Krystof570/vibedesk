import { chromium, expect } from "@playwright/test";
import { strToU8, unzipSync, zipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

const site = process.argv[2] ?? "http://127.0.0.1:3062";
assert.match(site, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({
  executablePath:
    process.env.VIBEDESK_CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const cdp = await page.context().newCDPSession(page);
const errors = [];
let calls = 0;
const start = Date.now();
const results = { simulated: true, memoryMiB: [] };
const saved = () =>
  expect(page.locator("footer")).toContainText("Uloženo lokálně");
const shot = async (name) => {
  if (process.env.AUDIT_SHOTS)
    await page.screenshot({
      path: process.env.AUDIT_SHOTS + "/" + name + ".png",
    });
};
const sample = async () => {
  await cdp.send("HeapProfiler.collectGarbage");
  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  results.memoryMiB.push(Math.round((usedSize / 1048576) * 10) / 10);
};
const timings = (values) => {
  const sorted = values.sort((a, b) => a - b);
  return {
    count: values.length,
    medianMs: sorted[Math.floor(values.length / 2)],
    p95Ms: sorted[Math.ceil(values.length * 0.95) - 1],
  };
};
page.on("pageerror", (e) => errors.push(e.name));
try {
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action !== "chat")
      return route.fulfill({
        json: { ai: true, auth: true, paidEnabled: false },
      });
    assert.equal(body.paid, false);
    const content = "Zkušební odpověď " + ++calls + ".";
    const event = { choices: [{ delta: { content }, finish_reason: "stop" }] };
    return route.fulfill({
      contentType: "text/event-stream",
      body: "data: " + JSON.stringify(event) + "\n\ndata: [DONE]\n\n",
    });
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const consent = page.getByRole("dialog", { name: "Odeslat zadání k AI" });
  await page.addLocatorHandler(consent, () =>
    consent.getByRole("button", { name: "Odeslat k AI" }).click(),
  );
  await page.goto(site);
  await page.getByLabel("Pracovní režim").selectOption("ASK");
  await sample();
  const turns = [];
  for (let n = 1; n <= 50; n++) {
    const before = Date.now();
    await page
      .locator(".box textarea")
      .fill("Jak mám ověřit krok " + n + " ve zkušebním rozpočtu?");
    await page.getByTitle("Odeslat", { exact: true }).click();
    await expect(page.locator("section.assistant").last()).toContainText(
      "Zkušební odpověď " + n + ".",
    );
    await saved();
    turns.push(Date.now() - before);
  }
  assert.equal(calls, 50);
  results.turns = timings(turns);
  await page.reload();
  await expect(page.locator(".feed section.assistant")).toHaveCount(50);
  await expect(page.locator(".feed section.user")).toHaveCount(50);
  await sample();
  await shot("chat");
  const files = {
    "index.html": strToU8(
      '<button onclick="this.textContent=42">Spočítat</button>',
    ),
  };
  for (let i = 1; i < 100; i++)
    files["data/list-" + i + ".json"] = strToU8(
      JSON.stringify({ i, text: "Položka ".repeat(120) }),
    );
  const before = Date.now();
  await page.locator('input[type="file"]').setInputFiles({
    name: "Přehled.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files)),
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await saved();
  results.importMs = Date.now() - before;
  await page.getByText("Náhled", { exact: true }).click();
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await frame.getByText("Spočítat").click();
  await expect(frame.getByText("42")).toBeVisible();
  await page.getByText("Kód", { exact: true }).click();
  const download = page.waitForEvent("download");
  await button("ZIP").click();
  const data = unzipSync(
    new Uint8Array(await readFile(await (await download).path())),
  );
  assert.deepEqual({ ...data }, files);
  results.files = Object.keys(data).length;
  await shot("files");
  const projects = () =>
    page.getByText("Projekty", { exact: true }).first().click();
  await projects();
  await button("+ Nový projekt").click();
  const dialog = page.getByRole("dialog", { name: "Název projektu" });
  await dialog.getByRole("textbox").fill("Projekt B");
  await dialog.getByRole("button", { name: "Vytvořit" }).click();
  await saved();
  await sample();
  const operations = [];
  for (let n = 0; n < 100; n++) {
    const t = Date.now();
    await projects();
    await button(n % 2 ? "Projekt B" : "Osobní prostor").click();
    await expect(page.locator("section.assistant")).toHaveCount(n % 2 ? 0 : 50);
    await saved();
    operations.push(Date.now() - t);
    if ((n + 1) % 25 === 0) await sample();
  }
  results.switches = timings(operations);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const input = page.locator(".box textarea");
  const edits = [];
  for (let n = 1; n <= 20; n++) {
    const t = Date.now();
    await input.fill("Test odezvy na pomalejším procesoru " + n);
    await saved();
    edits.push(Date.now() - t);
  }
  results.cpu4x = timings(edits);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await page.reload();
  await expect(input).toHaveValue(/procesoru 20$/);
  assert.equal(calls, 50);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ ...results, ms: Date.now() - start }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ calls, results, errors }));
  await shot("error");
  throw error;
} finally {
  await browser.close();
}
