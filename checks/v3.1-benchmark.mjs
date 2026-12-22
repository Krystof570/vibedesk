import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const baseline = process.argv[2] && resolve(process.argv[2]);
if (!baseline)
  throw Error("Předej cestu k sestavené izolované kopii verze 3.0.");
const current = fileURLToPath(new URL("..", import.meta.url));
const port = 3049;
const scenarios = [
  ["Vícestránkový web", "multipage preview keeps relative assets", "místní"],
  ["Firemní aplikace", "Business Workspace: chapters, expenses", "simulace"],
  ["Deset následných úprav", "ten exact Czech edits change one word", "místní"],
  [
    "Oprava podle funkčního testu",
    "a failed browser check drives one scoped repair",
    "simulace",
  ],
  [
    "Velký projekt",
    "large synthetic repository routes only relevant source",
    "simulace",
  ],
  [
    "Rozsáhlý dokument",
    "ten exact Czech edits preserve a long document",
    "místní",
  ],
  [
    "Obnova přerušené práce",
    "recover a cut file after reload without duplicating complete files",
    "simulace",
  ],
];

async function run(root) {
  for (const file of [
    ".env",
    ".env.local",
    ".env.production",
    ".env.production.local",
  ]) {
    if (existsSync(join(root, file)))
      throw Error("Benchmark potřebuje kopii bez " + file);
  }
  // Refuse to reuse a server that may belong to a different revision.
  await new Promise((resolve, reject) => {
    const probe = createServer().once("error", reject);
    probe.listen(port, "127.0.0.1", () => probe.close(resolve));
  });
  const output = mkdtempSync(join(root, ".next/vibedesk-benchmark-"));
  const env = {
    ...process.env,
    LANG: "C.UTF-8",
    LC_ALL: "C.UTF-8",
    VIBEDESK_E2E_PORT: String(port),
  };
  for (const name of Object.keys(env)) {
    if (
      name.startsWith("DESK_") ||
      /(?:TOKEN|API_KEY|_ENABLED|_LOCAL_MODELS)$/.test(name)
    )
      delete env[name];
  }
  const result = spawnSync(
    process.execPath,
    [
      join(root, "node_modules/@playwright/test/cli.js"),
      "test",
      "--workers=1",
      "--output=" + output,
      "--grep",
      scenarios.map(([, title]) => title).join("|"),
      "--reporter=json",
    ],
    {
      cwd: root,
      env,
      encoding: "utf8",
      maxBuffer: 8_000_000,
      timeout: 180_000,
    },
  );
  if (result.error) throw result.error;
  const report = JSON.parse(result.stdout);
  const tests = new Map();
  function visit(suite) {
    for (const spec of suite.specs ?? []) {
      const match = scenarios.find(([, title]) => spec.title.includes(title));
      if (match) {
        const [name] = match;
        const test = spec.tests[0];
        const attempt = test.results.at(-1);
        const metrics =
          attempt?.stdout.flatMap(({ text }) => {
            try {
              const value = JSON.parse(text);
              return value.provider === "simulated" || value.requests === 0
                ? [value]
                : [];
            } catch {
              return [];
            }
          }) ?? [];
        tests.set(name, { status: attempt?.status ?? "missing", metrics });
      }
    }
    for (const child of suite.suites ?? []) visit(child);
  }
  for (const suite of report.suites) visit(suite);
  if (result.status !== 0 || tests.size !== scenarios.length)
    process.exitCode = 1;
  return tests;
}

const v30 = await run(baseline);
const v31 = await run(current);
console.log(
  JSON.stringify(
    scenarios.map(([scenario, , mode]) => ({
      scenario,
      mode,
      v30: v30.get(scenario) ?? { status: "missing" },
      v31: v31.get(scenario) ?? { status: "missing" },
    })),
    null,
    2,
  ),
);
