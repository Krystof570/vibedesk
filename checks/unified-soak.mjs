import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";

const duration = Number(process.env.SOAK_MINUTES ?? 60) * 60_000;
assert(Number.isFinite(duration) && duration > 0);
const port = Number(process.env.VIBEDESK_E2E_PORT ?? 3044);
assert(Number.isInteger(port) && port > 1023 && port <= 65535);
const url = "http://127.0.0.1:" + port;
const env = { ...process.env };
for (const name of Object.keys(env)) {
  if (/^(DESK_|.*API_KEY|GH_TOKEN|GITHUB_)/.test(name)) delete env[name];
}
const started = performance.now();
let rounds = 0;
let highestRssKiB = 0;
let server;
let runner;

async function shutdown(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, "exit");
  child.kill("SIGTERM");
  await exited;
}
process.once("SIGTERM", async () => {
  await shutdown(runner);
  await shutdown(server);
  process.exitCode = 143;
});
try {
  while (performance.now() - started < duration) {
    server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        String(port),
      ],
      { env, stdio: "inherit" },
    );
    try {
      async function ready() {
        for (
          let attempt = 0;
          attempt < 60 && server.exitCode === null;
          attempt++
        ) {
          const result = await fetch(url).catch(() => undefined);
          if (result?.ok) {
            await result.body.cancel();
            return;
          }
          await wait(250);
        }
        throw Error("Produkční server se nespustil.");
      }
      await ready();
      const elapsedMs = Math.round(performance.now() - started);
      console.log(
        JSON.stringify({ round: rounds + 1, elapsedMs, serverPid: server.pid }),
      );
      runner = spawn(
        process.execPath,
        [
          "node_modules/@playwright/test/cli.js",
          "test",
          "desk.spec.ts",
          "reliability.spec.ts",
          "project-engine.spec.ts",
          "intelligent-workspace.spec.ts",
          "release.spec.ts",
          "professional.spec.ts",
          "pro.spec.ts",
          "unified-workspace.spec.ts",
          "unified-benchmark.spec.ts",
          "github.spec.ts",
          "--reporter=line",
        ],
        { env, stdio: "inherit" },
      );
      const sampler = setInterval(async () => {
        const status = await readFile(
          "/proc/" + server.pid + "/status",
          "utf8",
        ).catch(() => "");
        const rssKiB = Number(status.match(/^VmRSS:\s+(\d+)/m)?.[1]) || 0;
        highestRssKiB = Math.max(highestRssKiB, rssKiB);
      }, 1000);
      try {
        const [code] = await once(runner, "exit");
        assert.equal(code, 0, "Selhala sada opakovaných scénářů.");
      } finally {
        clearInterval(sampler);
      }
      rounds++;
      console.log(
        JSON.stringify({
          completed: rounds,
          elapsedMs: Math.round(performance.now() - started),
          peakServerRssMiB: Math.round(highestRssKiB / 1024),
        }),
      );
    } finally {
      await shutdown(server);
    }
  }
  console.log(
    JSON.stringify({
      passed: true,
      rounds,
      elapsedMs: Math.round(performance.now() - started),
      peakServerRssMiB: Math.round(highestRssKiB / 1024),
    }),
  );
} finally {
  await shutdown(runner);
  await shutdown(server);
}
