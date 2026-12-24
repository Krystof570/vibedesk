// Fixed executable, no shell and no access to the selected project's working directory.
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { trustedExecutable } from "./git.mjs";
async function find() {
  if (process.platform !== "win32") return trustedExecutable("codex");
  const direct = await trustedExecutable("codex.exe");
  if (direct) return direct;
  const arch = process.arch === "arm64" ? "arm64" : "x64";
  const triple =
    arch === "x64" ? "x86_64-pc-windows-msvc" : "aarch64-pc-windows-msvc";
  const npm = join("node_modules", "@openai");
  const suffix = join("vendor", triple, "bin", "codex.exe");
  // Node's official global npm installation places codex.cmd in this PATH
  // directory. Resolve its fixed native package layout without executing a shim.
  return (
    (await trustedExecutable(
      join(
        npm,
        "codex",
        "node_modules",
        "@openai",
        "codex-win32-" + arch,
        suffix,
      ),
    )) ?? trustedExecutable(join(npm, "codex-win32-" + arch, suffix))
  );
}
const environment = () =>
  Object.fromEntries(
    [
      "PATH",
      "HOME",
      "USERPROFILE",
      "SystemRoot",
      "SYSTEMROOT",
      "HOMEDRIVE",
      "HOMEPATH",
      "LOCALAPPDATA",
      "APPDATA",
      "TEMP",
      "TMP",
      "LANG",
    ].flatMap((key) => (process.env[key] ? [[key, process.env[key]]] : [])),
  );
export const codexArgs = [
  "exec",
  "--ignore-user-config",
  "--ignore-rules",
  "--ephemeral",
  "--sandbox",
  "read-only",
  "--skip-git-repo-check",
  "-c",
  'forced_login_method="chatgpt"',
  "-c",
  'approval_policy="never"',
  "-c",
  'web_search="disabled"',
  "-c",
  'shell_environment_policy.inherit="none"',
  ...[
    "shell_tool",
    "unified_exec",
    "apps",
    "plugins",
    "hooks",
    "multi_agent",
    "multi_agent_v2",
  ].flatMap((key) => ["--disable", key]),
  "--json",
  "-",
];
export function chatGPTLogin(text) {
  return (
    /^(?:Logged in using ChatGPT|Logged in with ChatGPT)\s*$/im.test(text) &&
    !/api key|access token/i.test(text)
  );
}
function invoke(program, cwd, args, signal, input = "", progress = () => {}) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const child = spawn(program, args, {
      cwd,
      env: environment(),
      shell: false,
      windowsHide: true,
      stdio: "pipe",
    });
    const abort = () => child.kill("SIGKILL");
    signal.addEventListener("abort", abort, { once: true });
    let stdout = "",
      stderr = "",
      line = "",
      answer = "",
      completed = false,
      failed = false,
      blocked = false;
    child.stdin.on("error", () => {});
    child.stdin.end(input);
    child.stderr.setEncoding("utf8").on("data", (chunk) => {
      stderr = (stderr + chunk).slice(-4096);
    });
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      stdout += chunk;
      if (stdout.length > 1500000) {
        blocked = true;
        abort();
        return;
      }
      if (!input) return;
      line += chunk;
      while (line.includes("\n")) {
        const i = line.indexOf("\n");
        const raw = line.slice(0, i);
        line = line.slice(i + 1);
        try {
          if (!raw.trim()) continue;
          const event = JSON.parse(raw);
          if (event.type === "turn.completed") completed = true;
          if (event.type === "turn.failed" || event.type === "error")
            failed = true;
          if (event.type === "turn.started")
            progress("Codex zpracovává zadání");
          if (
            event.type === "item.completed" &&
            event.item?.type === "agent_message"
          ) {
            answer = event.item.text;
            progress("Přijímám návrh");
          }
          if (
            ["command_execution", "mcp_tool_call", "file_change"].includes(
              event.item?.type,
            )
          ) {
            blocked = true;
            abort();
          }
        } catch {
          blocked = true;
          abort();
        }
      }
    });
    child.on("error", () => {
      signal.removeEventListener("abort", abort);
      reject(Error("Codex CLI nelze spustit."));
    });
    child.on("close", (code) => {
      signal.removeEventListener("abort", abort);
      if (signal.aborted)
        return reject(Error("Úloha byla zastavena nebo vypršel čas."));
      if (blocked)
        return reject(Error("Neplatný výstup nebo zakázaná operace Codexu."));
      if (!input) return resolve(code === 0 ? stdout + "\n" + stderr : "");
      if (
        code !== 0 ||
        !completed ||
        failed ||
        line.trim() ||
        typeof answer !== "string" ||
        !answer.trim() ||
        answer.length > 240000
      )
        return reject(
          Error(
            /quota|usage limit|rate limit|429/i.test(stdout + stderr)
              ? "Limit Codexu vyčerpán. Počkej na obnovení tarifu."
              : "Codex nevrátil návrh. Ověř přihlášení ChatGPT a aktualizuj oficiální CLI.",
          ),
        );
      resolve(answer);
    });
  });
}
async function isolated(action) {
  const dir = await mkdtemp(join(tmpdir(), "vibedesk-ask-"));
  try {
    return await action(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
async function authenticated(program, dir) {
  return chatGPTLogin(
    await invoke(program, dir, ["login", "status"], AbortSignal.timeout(12000)),
  );
}
export async function codexStatus() {
  const program = await find();
  return {
    installed: !!program,
    chatgpt:
      !!program && (await isolated((dir) => authenticated(program, dir))),
  };
}
let running;
export function cancelCodex() {
  running?.abort();
}
const testPrompt =
  "Zkouška připojení VibeDesk. Odpověz jediným slovem JAVOR, bez dalších znaků.";
export async function testCodex(confirm, progress) {
  const answer = await askCodex(testPrompt, confirm, progress);
  if (!/^JAVOR[.!]?$/i.test(answer.trim()))
    throw Error(
      "Codex odpověděl, ale nepotvrdil zadané slovo JAVOR. Zopakuj test později.",
    );
  return "JAVOR";
}

export async function askCodex(prompt, confirm, progress) {
  if (running) throw Error("Codex už pracuje.");
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 60000)
    throw Error("Neplatná velikost zadání.");
  const controller = (running = new AbortController());
  const signal = AbortSignal.any([
    controller.signal,
    AbortSignal.timeout(480000),
  ]);
  try {
    const program = await find();
    if (!program || !(await confirm(program, prompt.length)))
      throw Error("Spuštění nebylo potvrzeno.");
    return await isolated(async (dir) => {
      signal.throwIfAborted();
      if (!(await authenticated(program, dir)))
        throw Error(
          "Použij codex login a Sign in with ChatGPT. API klíč není povolen.",
        );
      return invoke(program, dir, codexArgs, signal, prompt, progress);
    });
  } finally {
    running = undefined;
  }
}
