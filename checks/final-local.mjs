// Fixed local fixtures only. Refuse to run if a real service owns either port.
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";

const servers = [];
const host = "127.0.0.1";
const site = "http://" + host + ":3069";
const password = randomBytes(24).toString("hex");
let browser, child;
const queries = [];
try {
  for (const [provider, port] of [
    ["Ollama", 11434],
    ["LMStudio", 1234],
  ]) {
    const model = "qa-" + provider;
    const server = createServer(async (req, res) => {
      if (req.method === "GET" && req.url === "/v1/models") {
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(
          JSON.stringify({ data: [{ id: model, context_length: 32000 }] }),
        );
      }
      if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
        res.writeHead(404);
        return res.end();
      }
      let input = "";
      for await (const chunk of req) input += chunk;
      const body = JSON.parse(input);
      if (body.model !== model || !body.stream) {
        res.writeHead(400);
        return res.end();
      }
      queries.push(provider);
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      const event = {
        model,
        choices: [
          {
            delta: { content: "Místní test " + provider },
            finish_reason: "stop",
          },
        ],
      };
      res.end("data: " + JSON.stringify(event) + "\n\ndata: [DONE]\n\n");
    });
    server.listen(port, host);
    await once(server, "listening");
    servers.push(server);
  }
  child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      host,
      "--port",
      "3069",
    ],
    {
      env: {
        PATH: process.env.PATH,
        NEXT_TELEMETRY_DISABLED: "1",
        DESK_PASSWORD: password,
        OLLAMA_ENABLED: "1",
        OLLAMA_LOCAL_MODELS: "qa-Ollama",
        LMSTUDIO_ENABLED: "1",
        LMSTUDIO_LOCAL_MODELS: "qa-LMStudio",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let ready = false;
  child.stdout.on("data", (chunk) => {
    if (chunk.toString().includes("Ready in")) ready = true;
  });
  child.stderr.resume();
  for (let n = 0; n < 100 && !ready && child.exitCode === null; n++)
    await wait(150);
  assert.ok(ready);
  browser = await chromium.launch({
    executablePath:
      process.env.VIBEDESK_CHROMIUM ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(site);
  await page.getByPlaceholder("Heslo").fill(password);
  await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  const session = (await page.context().cookies()).find(
    (v) => v.name === "desk",
  );
  assert.ok(session?.httpOnly && session.sameSite === "Strict");
  const result = await page.evaluate(async () => {
    const post = async (data) =>
      fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    const summary = [];
    const services = (await (await post({ action: "status" })).json()).providers
      .filter((x) => x.enabled)
      .map((x) => x.name)
      .sort();
    for (const provider of ["Ollama", "LMStudio"]) {
      const models = await (await post({ action: "models", provider })).json();
      const model = models[0].id;
      const fields = {
        action: "chat",
        provider,
        model,
        messages: [{ role: "user", content: "Zkouška" }],
      };
      const paid = await post({ ...fields, paid: true });
      const answer = await post({ ...fields, paid: false });
      const text = await answer.text();
      summary.push([
        provider,
        models.length,
        models[0].free,
        paid.status,
        answer.status,
        text.includes("Místní test " + provider),
        text.includes("[DONE]"),
      ]);
    }
    const statuses = [];
    for (let i = 0; i < 57; i++)
      statuses.push(
        (await post({ action: "chat", provider: "Ollama", paid: true })).status,
      );
    return {
      services,
      summary,
      blocked: statuses.filter((x) => x === 403).length,
      limit: statuses.at(-1),
    };
  });
  assert.deepEqual(result.services, ["LMStudio", "Ollama"]);
  for (const [provider, ...outcome] of result.summary)
    assert.deepEqual(outcome, [1, true, 403, 200, true, true], provider);
  assert.deepEqual(queries, ["Ollama", "LMStudio"]);
  assert.equal(result.blocked, 56);
  assert.equal(result.limit, 429);
  console.log(
    "Simulovaná inference přes lokální HTTP, skutečná relace a limit",
    JSON.stringify(result),
  );
} finally {
  await browser?.close();
  if (child && child.exitCode === null) child.kill();
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
}
