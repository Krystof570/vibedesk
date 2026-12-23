import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const intermediate = path.join(root, ".desktop-build");
const appDir = path.join(intermediate, "app");
const server = path.join(root, ".next", "standalone");
const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));

if (!process.argv.includes("--reuse-next")) {
  const built = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build", "--webpack"], {
    cwd: root, env: { ...process.env, VIBEDESK_DESKTOP_BUILD: "1", NEXT_TELEMETRY_DISABLED: "1" },
    stdio: "inherit",
  });
  if (built.status !== 0) process.exit(built.status ?? 1);
}

await mkdir(appDir, { recursive: true });
await cp(path.join(root, ".next", "static"), path.join(server, ".next", "static"), { recursive: true });
await cp(path.join(root, "public"), path.join(server, "public"), { recursive: true });
// Desktop does not use Next draft mode. Keep build-specific preview keys and
// the server action key out of the distributed server manifests.
const nextFiles = path.join(server, ".next");
const emptyPreview = { previewModeId: "", previewModeSigningKey: "", previewModeEncryptionKey: "" };
for (const [file, replace] of [
  ["prerender-manifest.json", (value) => ({ ...value, preview: emptyPreview })],
  ["server/preview-props.json", () => emptyPreview],
  ["server/server-reference-manifest.json", (value) => ({ ...value, encryptionKey: "" })],
]) {
  const manifest = path.join(nextFiles, file);
  const value = JSON.parse(await readFile(manifest, "utf8"));
  await writeFile(manifest, JSON.stringify(replace(value)));
}
await cp(path.join(root, "desktop", "preload.cjs"), path.join(appDir, "preload.cjs"));
await writeFile(path.join(appDir, "package.json"), JSON.stringify({
  name: "vibedesk-desktop", productName: "VibeDesk Desktop", version: pkg.version, main: "main.mjs",
  type: "module", private: true, description: pkg.description, author: "VibeDesk",
}, null, 2));
await build({
  entryPoints: [path.join(root, "desktop", "main.mjs")],
  outfile: path.join(appDir, "main.mjs"),
  bundle: true, platform: "node", format: "esm", target: "node24", external: ["electron"],
});

if (process.argv.includes("--prepare")) process.exit(0);
const { build: pack, Platform, Arch } = await import("electron-builder");
const linux = process.argv.includes("--linux");
const windowsTargets = process.argv.includes("--portable") ? ["nsis", "portable"] : ["nsis"];
await pack({
  projectDir: root,
  config: {
    appId: "cz.vibedesk.desktop", productName: "VibeDesk Desktop",
    electronVersion: pkg.devDependencies.electron,
    ...(!linux && process.platform !== "win32" ? { toolsets: { wine: "1.0.1" } } : {}),
    ...(process.env.VIBEDESK_ELECTRON_DIST ? { electronDist: process.env.VIBEDESK_ELECTRON_DIST } : {}),
    directories: { app: appDir, output: path.join(intermediate, "dist") },
    files: ["main.mjs", "preload.cjs", "package.json"],
    afterPack: async ({ appOutDir }) => {
      // The Next.js traced server is a separate runtime. electron-builder's
      // normal resource filters omit node_modules from that standalone output.
      const workspace = path.join(appOutDir, "resources", "workspace-server");
      await cp(server, workspace, {
        recursive: true,
        filter: (entry) => !/^(?:\.env(?:$|\.)|\.git$|provider-vault\.bin$)|\.(?:pem|pfx|key)$/i.test(path.basename(entry)),
      });
      await readFile(path.join(workspace, "node_modules", "next", "package.json"));
    },
    // The launcher is bundled and the traced Next.js server has its own modules.
    beforeBuild: async () => false,
    electronFuses: {
      runAsNode: false,
      enableNodeOptionsEnvironmentVariable: false,
      grantFileProtocolExtraPrivileges: false,
      onlyLoadAppFromAsar: true,
    },
    win: { signAndEditExecutable: false },
    nsis: {
      artifactName: "VibeDesk-Desktop-${version}-${arch}-Setup.${ext}",
      oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true,
      deleteAppDataOnUninstall: false,
      runAfterFinish: false,
    },
    portable: { artifactName: "VibeDesk-Desktop-${version}-${arch}-Portable.${ext}" },
    linux: { category: "Development" },
    publish: null,
  },
  targets: linux ? Platform.LINUX.createTarget(["dir"], Arch.x64) : Platform.WINDOWS.createTarget(windowsTargets, Arch.x64),
  publish: "never",
});
