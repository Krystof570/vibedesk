import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

const targets = process.argv.slice(2);
assert.equal(targets.length, 2, "Zadej místní adresy verzí 1.7 a 2.0.");
for (const site of targets) assert.match(site, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
try {
  for (const [index, site] of targets.entries()) {
    const page = await browser.newPage();
    const rule =
      "Povinné pravidlo: Částky fiktivního projektu eviduj v českých korunách.";
    let calls = 0;
    let finalRequest = [];
    await page.route("**/api", (route) => {
      const body = route.request().postDataJSON();
      if (body.action !== "chat")
        return route.fulfill({
          json: { ai: true, auth: true, paidEnabled: false },
        });
      assert.equal(body.paid, false);
      calls++;
      finalRequest = body.messages;
      return route.fulfill({
        contentType: "text/event-stream",
        body:
          "data: " +
          JSON.stringify({
            choices: [
              {
                delta: { content: "Fiktivní odpověď " + calls },
                finish_reason: "stop",
              },
            ],
          }) +
          "\n\ndata: [DONE]\n\n",
      });
    });
    const consent = page.getByRole("dialog", { name: "Odeslat zadání k AI" });
    await page.addLocatorHandler(consent, async () => {
      await consent.getByRole("button", { name: "Odeslat k AI" }).click();
    });
    const started = Date.now();
    await page.goto(site);
    await page.getByLabel("Pracovní režim").selectOption("ASK");
    for (let turn = 1; turn <= 30; turn++) {
      await page
        .locator(".box textarea")
        .fill(
          turn === 1
            ? rule
            : "Popiš krok číslo " + turn + " fiktivního rozpočtu.",
        );
      await page.getByTitle("Odeslat", { exact: true }).click();
      await expect(page.locator("section.assistant").last()).toContainText(
        "Fiktivní odpověď " + turn,
      );
      await expect(page.getByTitle("Odeslat", { exact: true })).toBeVisible();
    }
    const retained = finalRequest.some(({ content }) => content.includes(rule));
    assert.equal(retained, index === 1);
    assert.equal(calls, 30);
    console.log(
      JSON.stringify({
        release: index === 0 ? "1.7" : "2.0",
        simulated: true,
        calls,
        retained,
        finalMessages: finalRequest.length,
        finalCharacters: finalRequest.reduce((n, m) => n + m.content.length, 0),
        elapsedMs: Date.now() - started,
      }),
    );
    await page.close();
  }
} finally {
  await browser.close();
}
