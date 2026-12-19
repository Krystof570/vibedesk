import http from "node:http";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const seconds = Number(process.env.STREAM_TEST_SECONDS || "180");
const target = process.env.STREAM_TEST_SITE || "http://127.0.0.1:3044";
if (![60, 180, 300, 600].includes(seconds))
  throw Error("Unsupported test duration");
const server = http.createServer(async (req, res) => {
  if (req.url != "/api") {
    const r = await fetch(target + req.url);
    res.writeHead(r.status, {
      "Content-Type": r.headers.get("content-type") || "text/plain",
    });
    res.end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  let json = "";
  for await (const part of req) json += part;
  const { action } = JSON.parse(json);
  if (action !== "chat") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end('{"auth":true,"ai":true}');
    return;
  }
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const source =
    '@@APP {"id":"new","rev":0,"name":"Pomalý projekt"}\n@@FILE index.html\n<!doctype html><button onclick="this.textContent=42">Test</button><script src="script.js"></script>\n@@END\n@@FILE script.js\nconsole.log("český test")\n@@END\n@@DONE';
  const start = Date.now();
  const intervals = seconds / 10;
  for (let n = 0; n <= intervals; n++) {
    const data =
      "data: " +
      JSON.stringify({
        choices: [
          {
            delta: {
              content: source.slice(
                Math.floor((n * source.length) / (intervals + 1)),
                Math.floor(((n + 1) * source.length) / (intervals + 1)),
              ),
            },
            finish_reason: n === intervals ? "stop" : null,
          },
        ],
      }) +
      "\n\n";
    res.write(": heartbeat\n\n" + data.slice(0, 8));
    res.write(data.slice(8));
    if (n < intervals) await wait(process.env.FAST ? 15 : 10000);
  }
  res.end("data: [DONE]\n\n");
  console.log("SSE ms", Date.now() - start);
});
server.listen(0, "127.0.0.1");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.locator(".box textarea").fill("Pomalý projekt");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await page
    .locator("p[role=alert]")
    .or(page.getByText("Zkontrolovat změnu"))
    .first()
    .waitFor({ timeout: (seconds + 40) * 1000 });
  console.log(
    (await page.locator(".assistant").last().innerText()).slice(0, 350),
  );
  await page.getByText("Zkontrolovat změnu").click({ timeout: 3000 });
  await page.getByText("Přijmout", { exact: true }).click();
  await page.locator(".cm-content").waitFor();
  await page.locator("footer").getByText("Uloženo lokálně").waitFor();
  await page.reload();
  await page.getByText("Náhled", { exact: true }).click();
  const f = page.frameLocator("iframe");
  await f.getByText("Test", { exact: true }).click();
  await f.getByText("42", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("reload and interactive preview OK");
} finally {
  await browser.close();
  server.close();
}
