import { listPackage, extractAll } from "@electron/asar";
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";

const [resources, extracted] = process.argv.slice(2);
if (!resources || !extracted) throw Error("Set the packaged resources and extracted launcher directories.");
const asar = path.join(resources, "app.asar");
const launcher = listPackage(asar).map((entry) => entry.replaceAll("\\", "/")).sort();
const expected = ["/main.mjs", "/package.json", "/preload.cjs"];
if (JSON.stringify(launcher) !== JSON.stringify(expected)) throw Error("The launcher archive contains unexpected files.");
const server = path.join(resources, "workspace-server");
const next = JSON.parse(await readFile(path.join(server, "node_modules", "next", "package.json"), "utf8"));
if (next.name !== "next") throw Error("The standalone Next.js runtime is missing.");
const manifests = [
  ["prerender-manifest.json", (value) => Object.values(value.preview)],
  ["server/preview-props.json", (value) => Object.values(value)],
  ["server/server-reference-manifest.json", (value) => [value.encryptionKey]],
];
for (const [file, keys] of manifests) {
  const values = keys(JSON.parse(await readFile(path.join(server, ".next", file), "utf8")));
  if (values.some(Boolean)) throw Error("The package contains generated framework credentials.");
}
async function inspect(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (/^(?:\.env(?:$|\.)|\.git$|provider-vault\.bin$)|\.(?:pem|pfx|key)$/i.test(entry.name) ||
        (entry.isFile() && /^(?:login data|cookies)$/i.test(entry.name)))
      throw Error("The package contains a configuration or profile file: " + entry.name);
    if (entry.isDirectory()) await inspect(path.join(dir, entry.name));
  }
}
await inspect(resources);
await mkdir(extracted, { recursive: true });
extractAll(asar, extracted);
console.log("Native archive layout, configuration files and generated framework credentials verified.");
