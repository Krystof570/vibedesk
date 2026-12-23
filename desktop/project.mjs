import { constants } from "node:fs";
import { lstat, open, opendir, realpath } from "node:fs/promises";
import path from "node:path";
import { zipSync } from "fflate";

const accepted = /\.(?:html?|css|scss|less|[cm]?js|[cm]?ts|jsx|tsx|vue|svelte|json|txt|md|mdx|csv|xml|ya?ml|toml|py|rb|go|rs|java|cs|php|sql|png|jpe?g|gif|webp)$/i;
const raster = /\.(?:png|jpe?g|gif|webp)$/i;
const skip = /^(?:\.|node_modules$|dist$|build$|vendor$|coverage$|__proto__$|constructor$|prototype$)|secret|credential|password|token|[\\:\x00-\x1f]|[. ]$/i;
const device = /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i;
const decoder = new TextDecoder("utf-8", { fatal: true });
const utf8 = new TextEncoder();
const limits = { entries: 5000, files: 500, size: 6_000_000, images: 3_300_000 };

function samePath(a, b) {
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
}

async function safeRead(file, max) {
  const prior = await lstat(file);
  if (!prior.isFile() || prior.nlink !== 1 || prior.size > max ||
      !samePath(await realpath(file), file)) return;
  const noFollow = process.platform === "win32" ? 0 : constants.O_NOFOLLOW;
  const handle = await open(file, constants.O_RDONLY | constants.O_NONBLOCK | noFollow);
  try {
    const current = await handle.stat();
    if (!current.isFile() || current.size > max || current.nlink !== 1 ||
        current.ino !== prior.ino || current.dev !== prior.dev ||
        !samePath(await realpath(file), file)) return;
    const data = Buffer.alloc(current.size + 1);
    let offset = 0;
    while (offset < data.length) {
      const { bytesRead } = await handle.read(data, offset, data.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    const after = await handle.stat();
    if (offset === current.size && after.mtimeMs === current.mtimeMs && after.size === current.size)
      return data.subarray(0, offset);
  } finally {
    await handle.close();
  }
}

export async function collectProject(selected) {
  const root = await realpath(selected);
  if (root === path.parse(root).root) throw Error("Vyber konkrétní projektovou složku.");
  const name = path.basename(root);
  const files = Object.create(null);
  const names = new Set();
  let total = 0, images = 0, entries = 0, skipped = 0, textFiles = 0;

  async function visit(directory, prefix, depth) {
    if (!samePath(await realpath(directory), directory)) return;
    for await (const entry of await opendir(directory)) {
      if (++entries > limits.entries || names.size >= limits.files)
        throw Error("Projekt překračuje limit 500 souborů nebo 5 000 položek. Vyber menší složku.");
      const relative = prefix + entry.name;
      if (skip.test(entry.name) || device.test(entry.name) || relative.length >= 220) {
        skipped++;
        continue;
      }
      const target = path.join(directory, entry.name);
      if (entry.isDirectory() && depth < 16) {
        await visit(target, relative + "/", depth + 1);
        continue;
      }
      if (!entry.isFile() || !accepted.test(entry.name) || names.has(relative.toLowerCase())) {
        skipped++;
        continue;
      }
      const image = raster.test(relative);
      let bytes;
      try {
        bytes = await safeRead(target, image ? 2_000_000 : 199_999);
        if (bytes && !image) {
          const content = decoder.decode(bytes);
          if (/\x00|-----BEGIN .*PRIVATE KEY|github_pat_|gh[pousr]_|sk-[\w-]{15}|gsk_[\w-]{20}|AIza[\w-]{35}/i.test(content)) bytes = undefined;
          else bytes = utf8.encode(content);
        }
      } catch {
        bytes = undefined;
      }
      if (!bytes || total + bytes.length > limits.size || (image && images + bytes.length > limits.images)) {
        skipped++;
        continue;
      }
      names.add(relative.toLowerCase());
      files[relative] = bytes;
      total += bytes.length;
      if (image) images += bytes.length;
      else textFiles++;
    }
  }

  await visit(root, "", 0);
  if (!textFiles) throw Error("Ve složce nejsou podporované textové soubory.");
  return { name, archive: zipSync(files, { level: 1 }), count: names.size, skipped, root };
}
