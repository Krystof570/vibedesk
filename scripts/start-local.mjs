import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = process.env.VIBEDESK_PORT || "3000";
if (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
  console.error("VIBEDESK_PORT musí být číslo mezi 1024 a 65535.");
  process.exit(1);
}
const required = [
  ".next/BUILD_ID",
  ".next/server/preview-props.json",
  "node_modules/next/dist/bin/next",
];
if (
  required.some((path) => !existsSync(new URL("../" + path, import.meta.url)))
) {
  console.error(
    "Sestavení chybí nebo se nedokončilo. Spusť npm ci a npm run build.",
  );
  process.exit(1);
}
const child = spawn(
  process.execPath,
  [
    "--use-system-ca",
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    port,
  ],
  { cwd: root, stdio: "inherit" },
);
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
