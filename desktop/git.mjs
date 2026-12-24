import { execFile } from "node:child_process";
import { access, lstat, realpath } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const execute = promisify(execFile);

// Never search the selected project, relative PATH entries, or the renderer.
export async function trustedExecutable(name) {
  for (const dir of (process.env.PATH ?? "").split(path.delimiter).filter(path.isAbsolute)) {
    const entry = path.join(dir, name);
    try {
      await access(entry, constants.X_OK);
      return await realpath(entry);
    } catch { /* Optional local executable. */ }
  }
}

export async function gitStatus(root, confirm) {
  // A checkout can configure external helpers. Never run Git as part of a
  // plain import, or let Git discover a repository above the selected root.
  const metadata = path.join(root, ".git");
  const directory = await lstat(metadata).catch(() => undefined);
  if (!directory?.isDirectory() || !await confirm()) return undefined;
  const git = await trustedExecutable(process.platform === "win32" ? "git.exe" : "git");
  if (!git) return undefined;
  try {
    const { stdout } = await execute(git, [
      "--git-dir", metadata, "--work-tree", root, "--no-optional-locks",
      "-c", "core.fsmonitor=false", "-c", "core.hooksPath=" + (process.platform === "win32" ? "NUL" : "/dev/null"),
      "status", "--porcelain=v1", "--untracked-files=normal", "--ignore-submodules=all",
    ], { timeout: 3500, maxBuffer: 128000, windowsHide: true, cwd: path.dirname(git),
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_NO_LAZY_FETCH: "1" },
    });
    return stdout.split("\n").filter(Boolean).slice(0, 100);
  } catch {
    return undefined;
  }
}

export async function agentStatus() {
  const agents = [
    { name: "Claude Code", command: "claude", url: "https://code.claude.com/" },
    { name: "Codex", command: "codex", url: "https://developers.openai.com/codex/" },
    { name: "Google Antigravity", command: "agy", url: "https://antigravity.google/" },
  ];
  return Promise.all(agents.map(async ({ name, command, url }) => {
    if (!command) return { name, url };
    const commands = process.platform === "win32"
      ? [command + ".exe", command + ".cmd"] : [command];
    for (const executable of commands)
      if (await trustedExecutable(executable)) return { name, detected: true, url };
    return { name, detected: false, url };
  }));
}
