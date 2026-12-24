import { lstat, open, readFile, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";

export const providerNames = ["OpenRouter", "Gemini", "Groq", "Anthropic", "NVIDIA", "Cloudflare"];
export function validCredential(value) {
  return !!value && typeof value === "object" &&
    typeof value.key === "string" && /^[A-Za-z0-9._~+\/=-]{12,512}$/.test(value.key) &&
    (value.account === undefined || (typeof value.account === "string" && /^[a-f0-9]{32}$/.test(value.account))) &&
    (value.resource === undefined || (typeof value.resource === "string" &&
      value.resource.length <= 180 && /^projects\/\d+\/locations\/global\/keys\/[\w-]+$/.test(value.resource)));
}

export function secureStorage(storage, platform = process.platform) {
  try {
    return storage.isEncryptionAvailable() &&
      (platform !== "linux" || ![undefined, "unknown", "basic_text"].includes(storage.getSelectedStorageBackend()));
  } catch {
    return false;
  }
}

export function vault(file, storage) {
  return {
    usable: () => secureStorage(storage),
    async read() {
      if (!secureStorage(storage)) return {};
      try {
        const info = await lstat(file);
        if (!info.isFile() || info.nlink !== 1 || info.size > 16384) throw Error("Neplatný trezor");
        const values = JSON.parse(storage.decryptString(await readFile(file)));
        if (!values || typeof values !== "object" || Array.isArray(values) ||
            Object.entries(values).some(([name, value]) => !providerNames.includes(name) || !validCredential(value)))
          throw Error("Neplatný trezor");
        return values;
      } catch (error) {
        if (error?.code === "ENOENT") return {};
        throw Error("Zabezpečené klíče se nepodařilo načíst. Původní trezor zůstal uložený.");
      }
    },
    async write(values) {
      if (!secureStorage(storage)) throw Error("Systémové zabezpečené úložiště není dostupné.");
      const pending = file + "." + randomUUID() + ".tmp";
      const stream = await open(pending, "wx", 0o600);
      try {
        try {
          await stream.writeFile(storage.encryptString(JSON.stringify(values)));
          await stream.sync();
        } finally {
          await stream.close();
        }
        await rename(pending, file);
      } finally {
        await unlink(pending).catch(() => {});
      }
    },
  };
}
