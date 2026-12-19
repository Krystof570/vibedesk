import http from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const secondsList = (process.env.STREAM_TEST_DURATIONS || "60,180,300,600")
  .split(",")
  .map(Number);
assert(secondsList.every((seconds) => [60, 180, 300, 600].includes(seconds)));
const mock = http.createServer(async (req, res) => {
  if (req.url === "/v1/models") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        data: secondsList.map((seconds) => ({ id: "test-" + seconds })),
      }),
    );
    return;
  }
  if (req.url !== "/v1/chat/completions") {
    res.writeHead(404).end();
    return;
  }
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const seconds = Number(JSON.parse(raw).model.slice(5));
  if (!secondsList.includes(seconds)) {
    res.writeHead(400).end();
    return;
  }
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  res.write('data: {"choices":[{"delta":{"content":"První soubor. "}}]}\n\n');
  for (let n = 0; n < seconds / 10; n++) {
    await wait(process.env.FAST ? 20 : 10000);
    if (res.destroyed) return;
    res.write(": simulovaný tep\n\n");
  }
  res.end(
    'data: {"choices":[{"delta":{"content":"Druhý soubor."},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
  );
});
mock.listen(11434, "127.0.0.1");
await once(mock, "listening");
const port = process.env.STREAM_TEST_PORT || "3039";
const site = "http://127.0.0.1:" + port;
const pass = "test-duration-only-verified";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    port,
  ],
  {
    env: {
      ...process.env,
      OPENROUTER_API_KEY: "",
      DESK_ORIGIN: "",
      GITHUB_DESK_TOKEN: "",
      DESK_PASSWORD: pass,
      DESK_LOCAL_STREAM_SECONDS: "660",
      OLLAMA_ENABLED: "1",
      OLLAMA_LOCAL_MODELS: secondsList
        .map((value) => "test-" + value)
        .join(","),
    },
    stdio: "inherit",
  },
);
try {
  let status;
  for (let i = 0; i < 60; i++) {
    status = await fetch(site).catch(() => undefined);
    if (status?.ok) break;
    await wait(250);
  }
  assert(status?.ok, "server did not start");
  const headers = { Origin: site, "Content-Type": "application/json" };
  const post = (body) =>
    fetch(site + "/api", {
      headers,
      method: "POST",
      body: JSON.stringify(body),
    });
  const login = await post({ action: "login", password: pass });
  assert.equal(login.status, 200);
  headers.Cookie = login.headers.get("set-cookie").split(";")[0];
  const outcomes = await Promise.allSettled(
    secondsList.map(async (seconds) => {
      const start = performance.now();
      const response = await post({
        action: "chat",
        provider: "Ollama",
        model: "test-" + seconds,
        paid: false,
        messages: [{ role: "user", content: "test" }],
      });
      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type"), /^text\/event-stream/);
      const body = await response.text();
      assert.match(body, /První soubor/);
      assert.match(body, /Druhý soubor/);
      assert.match(body, /data: \[DONE\]/);
      assert.doesNotMatch(body, /"error"/);
      console.log(
        "Relay",
        seconds,
        "s",
        Math.round(performance.now() - start),
        "ms",
      );
    }),
  );
  for (const outcome of outcomes)
    if (outcome.status === "rejected") throw outcome.reason;
} finally {
  server.kill();
  mock.closeAllConnections();
  mock.close();
}
