// Exercise the actual parent process with a disposable CLI double. No user login, no network.
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  askCodex,
  cancelCodex,
  codexStatus,
  testCodex,
} from "../desktop/codex.mjs";
import assert from "node:assert/strict";
if (process.platform !== "linux") throw Error("Tento test předpokládá Linux.");
const dir = await mkdtemp(join(tmpdir(), "vibedesk-cli-double-"));
const originalPath = process.env.PATH;
try {
  const program = join(dir, "codex");
  process.env.PATH = dir;
  process.env.VIBEDESK_TEST_SENTINEL = "must-not-pass";
  const fake = (login) =>
    writeFile(
      program,
      `#!${process.execPath}
const fs=require('node:fs');
if(process.env.VIBEDESK_TEST_SENTINEL||fs.readdirSync('.').length)process.exit(2);
if(process.argv[2]==='login'&&process.argv[3]==='status'){
console.error(${JSON.stringify(login)});process.exit(0);
}
if(process.argv[2]!=='exec'||process.argv.at(-1)!=='-'||!process.argv.includes('read-only'))process.exit(3);
const text=fs.readFileSync(0,'utf8');
if(text==="limit"){console.error("usage limit");process.exit(1);}
console.log(JSON.stringify({type:"turn.started"}));
if(text==="wait")setInterval(()=>{},1000);
else if(text==="tool")console.log(JSON.stringify({type:"item.started",item:{type:"command_execution"}}));
else {
  console.log(JSON.stringify({type:"item.completed",item:{type:"agent_message",text:text.includes("JAVOR")?"JAVOR":text}}));
  if(text!=="partial") console.log(JSON.stringify({type:"turn.completed"}));
}
`,
      { mode: 0o700 },
    );
  await fake("Logged in using an API key");
  assert.deepEqual(await codexStatus(), { installed: true, chatgpt: false });
  await assert.rejects(
    askCodex("test", async () => true),
    /API klíč/,
  );
  await fake("Logged in using ChatGPT");
  assert.deepEqual(await codexStatus(), { installed: true, chatgpt: true });
  await assert.rejects(
    askCodex("test", async () => false),
    /potvrzeno/,
  );
  const input = "Změň jen datum. --model není argument";
  const phases = [];
  assert.equal(
    await askCodex(
      input,
      async (p, n) => p === program && n === input.length,
      (x) => phases.push(x),
    ),
    input,
  );
  assert.equal(phases.length, 2);
  assert.equal(await testCodex(async () => true), "JAVOR");
  await assert.rejects(
    askCodex("partial", async () => true),
    /nevrátil/,
  );
  await assert.rejects(
    askCodex("limit", async () => true),
    /Limit/,
  );
  await assert.rejects(
    askCodex("tool", async () => true),
    /zakázaná/,
  );
  await assert.rejects(
    askCodex("wait", async () => true, cancelCodex),
    /zastavena/,
  );
  console.log(
    "Simulovaná CLI ověřila izolaci, přihlášení, potvrzení, stdin, průběh, kvótu, odmítnutí nástroje a zastavení.",
  );
} finally {
  process.env.PATH = originalPath;
  delete process.env.VIBEDESK_TEST_SENTINEL;
  await rm(dir, { recursive: true, force: true });
}
