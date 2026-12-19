import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  constants,
  existsSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = process.env.VIBEDESK_PORT || "3000";
const prepare = process.argv.includes("--prepare");
const repair = process.argv.includes("--repair");
const next = "node_modules/next/dist/bin/next";
const installStamp = "node_modules/.vibedesk-install";
const buildStamp = ".next/.vibedesk-build";
const installFiles = [
  next,
  "public/pdf.worker.min.mjs",
  "public/pptx.js",
  "public/preview-react.js",
  "public/preview-compiler.wasm",
];
const buildFiles = [".next/BUILD_ID", ".next/server/app-paths-manifest.json"];

const at = (path) => join(root, path);
const present = (paths) => paths.every((path) => existsSync(at(path)));
const stamped = (path, value) =>
  existsSync(at(path)) && readFileSync(at(path), "utf8") === value;

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: "inherit" });
    const forward = () => child.kill();
    process.once("SIGTERM", forward);
    child.once("error", (error) => {
      process.off("SIGTERM", forward);
      reject(error);
    });
    child.once("exit", (code, signal) => {
      process.off("SIGTERM", forward);
      resolve(code ?? (signal === "SIGINT" ? 0 : 1));
    });
  });
}

async function checkPort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(Number(port), "127.0.0.1", () => probe.close(resolve));
  });
}

function npm(args) {
  return process.platform === "win32"
    ? run("cmd.exe", ["/d", "/s", "/c", "npm.cmd " + args.join(" ")])
    : run("npm", args);
}

async function install() {
  const lock = readFileSync(at("package-lock.json"));
  const version = JSON.parse(readFileSync(at("package.json"), "utf8")).version;
  const stamp = createHash("sha256")
    .update(lock)
    .update(
      process.versions.node.split(".")[0] +
        ":" +
        process.platform +
        ":" +
        process.arch,
    )
    .digest("hex");
  let installed = false;
  if (repair || !present(installFiles) || !stamped(installStamp, stamp)) {
    console.log(
      "Instaluji uzamčené závislosti. První spuštění vyžaduje internet.",
    );
    if (await npm(["ci"]))
      throw Error(
        "Instalace závislostí selhala. Zkontroluj připojení a výstup npm, potom spusť aplikaci znovu.",
      );
    if (!present(installFiles))
      throw Error(
        "Po instalaci chybí soubory editoru. Zkontroluj výstup npm a zkus opravu.",
      );
    writeFileSync(at(installStamp), stamp);
    installed = true;
  }
  const buildVersion = version + ":" + stamp;
  if (
    repair ||
    installed ||
    !present(buildFiles) ||
    !stamped(buildStamp, buildVersion)
  ) {
    console.log("Sestavuji VibeDesk.");
    if (await npm(["run", "build"]))
      throw Error(
        "Sestavení selhalo. Zkontroluj výstup výše a zkus aplikaci spustit znovu.",
      );
    if (!present(buildFiles))
      throw Error("Sestavení je neúplné. Spusť opravu.");
    writeFileSync(at(buildStamp), buildVersion);
  }
}

async function main() {
  if (Number(process.versions.node.split(".")[0]) < 24)
    throw Error(
      "Použij Node.js 24 LTS z https://nodejs.org/ a spusť VibeDesk znovu.",
    );
  if (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535)
    throw Error("VIBEDESK_PORT musí být číslo mezi 1024 a 65535.");
  await checkPort();
  if (prepare || repair) {
    try {
      copyFileSync(
        at(".env.example"),
        at(".env.local"),
        constants.COPYFILE_EXCL,
      );
      console.log(
        "Připravil jsem .env.local. Pro místní editory může zůstat prázdný. Připojení AI popisuje README.md.",
      );
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    await install();
  }
  if (!present(installFiles) || !present(buildFiles))
    throw Error(
      "Chybí závislosti nebo produkční sestavení. Spusť npm ci a npm run build nebo Spustit-VibeDesk.cmd.",
    );
  console.log(
    "Po hlášení Ready otevři http://127.0.0.1:" +
      Number(port) +
      "/. Ukončení pomocí Ctrl+C.",
  );
  const exit = await run(process.execPath, [
    "--use-system-ca",
    next,
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(Number(port)),
  ]);
  if (exit)
    throw Error(
      "Server se nespustil nebo skončil chybou. Zkontroluj výstup. Poškozené sestavení oprav přes Spustit-VibeDesk.cmd --repair.",
    );
}

main().catch((error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? "Port " +
          Number(port) +
          " je obsazený. Ukonči předchozí VibeDesk nebo uvolni tento port. Jiný port má samostatná data prohlížeče."
      : error.code === "ENOENT"
        ? "Chybí potřebný soubor nebo nástroj. Ověř úplnost rozbaleného projektu a instalaci Node.js s npm."
        : error.message,
  );
  process.exitCode = 1;
});
