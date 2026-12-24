import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { codexArgs, codexStatus, askCodex } from "../desktop/codex.mjs";

assert.equal(process.platform, "win32");
const status = await codexStatus();
assert.deepEqual(status, { installed: true, chatgpt: false });
let confirmed = false;
await assert.rejects(
  askCodex("Synthetic prompt", async (program) => {
    confirmed = true;
    assert.match(program, /codex-win32-x64.*codex\.exe$/i);
    const version = execFileSync(program, ["--version"], { encoding: "utf8" });
    const help = execFileSync(program, ["exec", "--help"], {
      encoding: "utf8",
    });
    for (const name of codexArgs.filter((arg) => arg.startsWith("--")))
      assert.ok(help.includes(name), name);
    const features = execFileSync(program, ["features", "list"], {
      encoding: "utf8",
    });
    for (const [i, name] of codexArgs.entries())
      if (codexArgs[i - 1] === "--disable")
        assert.ok(
          features.split(/\r?\n/).some((line) => line.startsWith(name + " ")),
          name,
        );
    console.log(
      version.trim(),
      "verified Windows options and installed program",
    );
    return true;
  }),
  /Sign in with ChatGPT/,
);
assert.equal(confirmed, true);
