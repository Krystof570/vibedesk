import http from "node:http";
import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { chromium, expect } from "@playwright/test";

const seconds = Number(process.env.SOAK_SECONDS || 65);
assert(Number.isInteger(seconds) && seconds >= 1 && seconds <= 600);
const target = process.env.STREAM_TEST_SITE || "http://127.0.0.1:3044";
const first =
  '@@APP {"id":"new","rev":0,"name":"Kontrola dlouhé relace"}\n@@FILE index.html\n<button>Vyzkoušet</button><script src="script.js"></script>\n@@END\n@@FILE script.js\nconst';
let requests = 0;
let originalClosed = false;
let resumed = "";
let paid = false;
const sse = (event) => "data: " + JSON.stringify(event) + "\n\n";
const server = http.createServer(async (req, res) => {
  try {
    if (req.url !== "/api") {
      const file = await fetch(new URL(req.url, target));
      res.writeHead(file.status, {
        "Content-Type": file.headers.get("content-type") || "text/plain",
      });
      res.end(Buffer.from(await file.arrayBuffer()));
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    const input = JSON.parse(body);
    if (input.action !== "chat") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ auth: true, ai: true }));
      return;
    }
    requests++;
    paid ||= input.paid !== false;
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
    });
    if (requests === 1) {
      res.write(sse({ choices: [{ delta: { content: first } }] }));
      const heartbeat = setInterval(() => res.write(": čekám\n\n"), 1000);
      res.once("close", () => {
        originalClosed = true;
        clearInterval(heartbeat);
      });
      return;
    }
    resumed = input.messages.at(-1).content;
    const content =
      '@@FILE script.js\ndocument.querySelector("button").onclick = (event) => { event.target.textContent = "Hotovo"; };\n@@END\n@@DONE';
    res.end(
      sse({ choices: [{ delta: { content }, finish_reason: "stop" }] }) +
        "data: [DONE]\n\n",
    );
  } catch {
    res.destroy();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
try {
  const page = await browser.newPage();
  const dialogs = [];
  const errors = [];
  page.on("dialog", async (dialog) => {
    dialogs.push(dialog.type());
    await dialog.dismiss();
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("http://127.0.0.1:" + server.address().port);
  const draft = page.locator(".box textarea");
  await draft.fill("Vytvoř aplikaci pro ověření dlouhé relace");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(
    page.getByText("script.js · rozpracováno", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  const started = Date.now();
  const notice = page.getByText("Nejdřív dokonči nebo zastav generování.", {
    exact: true,
  });
  for (let run = 0; run < 5; run++) {
    await wait(seconds * 200);
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: "nepodporovany.xyz",
        mimeType: "text/plain",
        buffer: Buffer.from("Kontrola"),
      });
    await expect(notice).toHaveCount(1);
    assert.equal(requests, 1);
    assert.equal(dialogs.length, 0);
  }
  await page.getByRole("button", { name: "Zavřít oznámení" }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect.poll(() => originalClosed).toBe(true);
  await expect(page.locator(".result pre")).toContainText("const");
  await expect(
    page.getByText("Zkontrolovat změnu", { exact: true }),
  ).toHaveCount(0);
  await page.getByText("Pokračovat v generování", { exact: true }).click();
  await page.getByText("Zkontrolovat změnu", { exact: true }).click();
  await page.getByText("Přijmout", { exact: true }).click();
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await page.getByText("Náhled", { exact: true }).first().click();
  const button = page
    .frameLocator("iframe")
    .getByRole("button", { name: "Vyzkoušet" });
  await button.click();
  await expect(
    page.frameLocator("iframe").getByText("Hotovo", { exact: true }),
  ).toBeVisible();
  assert.equal(requests, 2);
  assert.match(resumed, /dokončené soubory: index\.html/);
  assert(!resumed.includes("<button>Vyzkoušet"));
  assert.equal(paid, false);
  assert.deepEqual(dialogs, []);
  assert.deepEqual(errors, []);
  console.log(
    "Soak with reload during streaming, no dialogs or duplicates; elapsed ms",
    Date.now() - started,
  );
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
