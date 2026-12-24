import { afterEach, expect, test } from "vitest";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import { collectProject } from "./project.mjs";
import { secureStorage, vault } from "./vault.mjs";

const temporary = [];
async function area() {
  const dir = await mkdtemp(join(tmpdir(), "vibedesk-desktop-test-"));
  temporary.push(dir);
  return dir;
}
afterEach(async () => {
  for (const dir of temporary.splice(0)) await rm(dir, { recursive: true, force: true });
});

test("copies source under the selected folder and excludes symlinks, credentials and dependency trees", async () => {
  const root = await area();
  await mkdir(join(root, "project"));
  await mkdir(join(root, "project", "node_modules"));
  await writeFile(join(root, "outside.txt"), "Zdroj mimo projekt");
  await writeFile(join(root, "project", "index.html"), "<h1>Místní projekt</h1>");
  await writeFile(join(root, "project", ".env.local"), "local-test-value");
  await writeFile(join(root, "project", "deploy.key"), "test-key-not-for-import");
  await writeFile(join(root, "project", "node_modules", "fake.js"), "ignored");
  if (process.platform !== "win32") await symlink(join(root, "outside.txt"), join(root, "project", "link.txt"));
  const imported = await collectProject(join(root, "project"));
  const archive = unzipSync(imported.archive);
  expect(Object.keys(archive)).toEqual(["index.html"]);
  expect(strFromU8(archive["index.html"])).toBe("<h1>Místní projekt</h1>");
  expect(imported.skipped).toBeGreaterThanOrEqual(3);
  expect(await readFile(join(root, "outside.txt"), "utf8")).toBe("Zdroj mimo projekt");
});

test("enforces encrypted storage, supports restart and deletion, rejects insecure Linux keychains", async () => {
  // Mock the OS facility to test persistence plumbing without copying any system secrets.
  const calls = new Map();
  const storage = {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => "gnome_libsecret",
    encryptString(value) {
      const sealed = "os-managed-encrypted-test-payload";
      calls.set(sealed, value);
      return Buffer.from(sealed);
    },
    decryptString: (value) => calls.get(value.toString()),
  };
  const path = join(await area(), "provider-vault.bin");
  const credentials = { OpenRouter: { key: "desktop-vault-test-only-fixture" } };
  await vault(path, storage).write(credentials);
  expect(await readFile(path, "utf8")).not.toContain(credentials.OpenRouter.key);
  expect(await vault(path, storage).read()).toEqual(credentials);
  await vault(path, storage).write({});
  expect(await vault(path, storage).read()).toEqual({});
  expect(secureStorage({ ...storage, getSelectedStorageBackend: () => "basic_text" }, "linux")).toBe(false);
  await writeFile(path, Buffer.from("damaged"));
  await expect(vault(path, storage).read()).rejects.toThrow("Původní trezor");
});

test("Git needs separate consent and never inspects the parent of an imported folder", async () => {
  const { gitStatus } = await import("./git.mjs");
  const root = await area();
  await mkdir(join(root, ".git"));
  await mkdir(join(root, "subdirectory"));
  let requests = 0;
  const decline = async () => { requests++; return false; };
  expect(await gitStatus(join(root, "subdirectory"), decline)).toBeUndefined();
  expect(requests).toBe(0);
  expect(await gitStatus(root, decline)).toBeUndefined();
  expect(requests).toBe(1);
});

test("Codex accepts only ChatGPT login and receives the request through stdin with restricted tools",async()=>{
 const {chatGPTLogin,codexArgs,askCodex}=await import("./codex.mjs");
 expect(chatGPTLogin("Logged in using ChatGPT\n")).toBe(true);
 expect(chatGPTLogin("Logged in using an API key")).toBe(false);
 expect(chatGPTLogin("unknown")).toBe(false);
 expect(codexArgs.at(-1)).toBe("-");
 expect(codexArgs).toContain("read-only");
 expect(codexArgs).toContain("--ignore-user-config");
 expect(codexArgs).toContain('forced_login_method="chatgpt"');
 expect(codexArgs).toContain("shell_tool");
 await expect(askCodex("x".repeat(61000))).rejects.toThrow("velikost");
});
