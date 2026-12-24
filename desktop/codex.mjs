// Fixed executable, no shell and no access to the selected project's working directory.
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { trustedExecutable } from "./git.mjs";
const find = () =>
  trustedExecutable(process.platform === "win32" ? "codex.exe" : "codex");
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
  "--ephemeral",
  "--sandbox",
  "read-only",
  "--skip-git-repo-check",
  "-c",
  'forced_login_method="chatgpt"',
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
          const event = JSON.parse(raw);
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
    child.on("error", () => reject(Error("Codex CLI nelze spustit.")));
    child.on("close", (code) => {
      signal.removeEventListener("abort", abort);
      if (signal.aborted)
        return reject(Error("Úloha byla zastavena nebo vypršel čas."));
      if (blocked)
        return reject(Error("Neplatný výstup nebo zakázaná operace Codexu."));
      if (!input) return resolve(code === 0 ? stdout + "\n" + stderr : "");
      if (
        code !== 0 ||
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
export async function askCodex(prompt, confirm, progress) {
  if (running) throw Error("Codex už pracuje.");
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 60000)
    throw Error("Neplatná velikost zadání.");
  const controller = (running = new AbortController());
  try {
    const program = await find();
    if (!program || !(await confirm(program, prompt.length)))
      throw Error("Spuštění nebylo potvrzeno.");
    return await isolated(async (dir) => {
      if (!(await authenticated(program, dir)))
        throw Error(
          "Použij codex login a Sign in with ChatGPT. API klíč není povolen.",
        );
      return invoke(
        program,
        dir,
        codexArgs,
        AbortSignal.any([controller.signal, AbortSignal.timeout(480000)]),
        prompt,
        progress,
      );
    });
  } finally {
    running = undefined;
  }
}
