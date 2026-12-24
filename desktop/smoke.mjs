import { _electron as electron, expect } from "@playwright/test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const root = await mkdtemp(path.join(tmpdir(), "vibedesk-native-"));
const project = path.join(root, "projekt Žluťoučký");
const shots = process.env.VIBEDESK_AUDIT_SHOTS;
const profile = path.join(root, "profile");
const executablePath = process.env.VIBEDESK_ELECTRON;
const appPath = process.env.VIBEDESK_ELECTRON_APP;
if (!executablePath) throw Error("Set VIBEDESK_ELECTRON to the built executable.");
await mkdir(project);
await mkdir(profile);
await writeFile(path.join(project, "index.html"), '<h1>Místní desktopový projekt</h1><button onclick="this.textContent=\'Funguje\'">Vyzkoušet náhled</button>');
await writeFile(path.join(project, ".env.local"), "only-test-placeholder");

const launch = () => electron.launch({
  executablePath,
  args: [...(appPath ? [appPath] : []), "--user-data-dir=" + profile],
  env: { ...process.env },
  chromiumSandbox: true,
  timeout: 45000,
});

let native;
let sealed;
async function closeElectron() {
  const instance = native;
  native = undefined;
  if (!instance) return;
  let deadline;
  try {
    await Promise.race([
      instance.close(),
      new Promise((resolve) => {
        deadline = setTimeout(() => { instance.process().kill(); resolve(); }, 6000);
      }),
    ]);
  } finally { clearTimeout(deadline); }
}
try {
  native = await launch();
  const window = await native.firstWindow({ timeout: 45000 });
  window.setDefaultTimeout(12000);
  await expect(window.getByRole("dialog", { name: "Průvodce AI" })).toBeVisible({ timeout: 25000 });
  if (shots) await window.screenshot({ path: path.join(shots, "welcome.png") });
  if (process.env.VIBEDESK_AUDIT_PLUS === "1") {
    await window.getByRole("button", { name: "Mám ChatGPT Plus" }).click();
    const plus = window.getByRole("dialog", { name: "ChatGPT Plus" });
    await expect(plus).toContainText("Sign in with ChatGPT");
    await plus.getByRole("button", { name: "Ověřit instalaci a přihlášení" }).click();
    await expect(plus.getByRole("status")).toContainText(/Codex jsem nenašel|Codex je nainstalovaný/, { timeout: 15000 });
    await expect(plus.getByRole("button", { name: "Odeslat živý test" })).toHaveCount(0);
    expect(await window.evaluate(() => typeof window.vibeDeskDesktop.testCodex)).toBe("function");
    if (shots) await window.screenshot({ path: path.join(shots, "plus.png") });
    await window.keyboard.press("Escape");
    await window.getByRole("button", { name: "Nastavení", exact: true }).click();
    await window.getByRole("button", { name: "Průvodce připojením AI" }).click();
  }
  expect(await native.evaluate(({ BrowserWindow, app }) => {
    const view = BrowserWindow.getAllWindows()[0].webContents;
    return [app.isPackaged, view.isDevToolsOpened()];
  })).toEqual([!appPath, false]);
  await window.getByRole("button", { name: "Začít bez připojení" }).click();
  const status = await window.evaluate(async () => {
    const response = await fetch("/api", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "status" }),
      signal: AbortSignal.timeout(8000),
    });
    return response.json();
  });
  expect(status.desktop).toBe(true);
  expect(status.auth).toBe(true);
  expect(status.ai).toBe(false);
  expect(await window.evaluate(() => typeof window.require)).toBe("undefined");
  if (process.platform === "win32") sealed = await native.evaluate(({ safeStorage }) => {
    if (!safeStorage.isEncryptionAvailable()) throw Error("Windows secure storage is unavailable.");
    return safeStorage.encryptString("desktop-smoke-fixture").toString("base64");
  });
  if (sealed) {
    // A disconnect in the empty test profile persists an empty vault via the real IPC.
    const result = await window.evaluate(() => window.vibeDeskDesktop.disconnectProvider("OpenRouter"));
    expect(result.stored).toBe(true);
    const file = await readFile(path.join(profile, "provider-vault.bin"));
    expect(file.byteLength).toBeGreaterThan(2);
    expect(await native.evaluate(({ safeStorage }, data) =>
      safeStorage.decryptString(Buffer.from(data, "base64")) === "{}", file.toString("base64"))).toBe(true);
  }
  await native.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
  }, project);
  await window.getByRole("button", { name: /^Projekty/ }).first().click();
  await window.getByRole("button", { name: "Otevřít místní složku" }).click();
  await expect(window.getByText(/Otevřena pracovní kopie složky projekt Žluťoučký\./)).toBeVisible();
  await window.getByText("Náhled", { exact: true }).click();
  const frame = window.frameLocator('iframe[title="Živý náhled"]');
  await frame.getByRole("button", { name: "Vyzkoušet náhled" }).click();
  await expect(frame.getByRole("button", { name: "Funguje" })).toBeVisible();
  await expect(window.locator("footer")).toContainText("Uloženo lokálně");
  if (shots) await window.screenshot({ path: path.join(shots, "preview.png") });
  await closeElectron();
  native = await launch();
  const restored = await native.firstWindow({ timeout: 45000 });
  restored.setDefaultTimeout(12000);
  await expect(restored.locator("footer")).toContainText("Uloženo lokálně");
  await expect(restored.getByText("projekt Žluťoučký", { exact: true }).first()).toBeVisible();
  if (sealed) expect(await native.evaluate(({ safeStorage }, value) =>
    safeStorage.decryptString(Buffer.from(value, "base64")), sealed)).toBe("desktop-smoke-fixture");
  if (sealed) {
    expect(await restored.evaluate(async () => (await window.vibeDeskDesktop.info()).vaultReady)).toBe(true);
    console.log("Zápis a otevření prázdného šifrovaného trezoru po restartu ověřeny.");
  }
  if (process.env.VIBEDESK_AUDIT_CLOSE === "1") {
    // Fail only the next write, then simulate the user's safe choice in the native dialog.
    const draft = restored.locator(".box textarea");
    await draft.click();
    await restored.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function () {
        IDBObjectStore.prototype.put = put;
        throw new DOMException("quota", "QuotaExceededError");
      };
    });
    const text = "Neuložený koncept ve Windows";
    await draft.fill(text);
    await expect(restored.locator("strong[role=alert]")).toContainText("Zápis selhal");
    if (shots) await restored.screenshot({ path: path.join(shots, "failed-write.png") });
    const safeChoice = await native.evaluate(({ BrowserWindow, dialog }) => new Promise((resolve) => {
      const original = dialog.showMessageBoxSync;
      const timer = setTimeout(() => { dialog.showMessageBoxSync = original; resolve(false); }, 8000);
      dialog.showMessageBoxSync = (_owner, options) => {
        dialog.showMessageBoxSync = original;
        clearTimeout(timer);
        resolve(options.defaultId === 0 && options.cancelId === 0 &&
          options.buttons[0] === "Zůstat v aplikaci");
        return 0;
      };
      BrowserWindow.getAllWindows()[0].close();
    }));
    expect(safeChoice).toBe(true);
    await expect(draft).toHaveValue(text);
    await restored.getByRole("button", { name: "Zkusit uložit znovu" }).click();
    await expect(restored.locator("footer")).toContainText("Uloženo lokálně");
    await restored.reload();
    await expect(draft).toHaveValue(text);
    console.log("Při chybě zápisu okno zůstalo otevřené a opakovaný zápis přežil obnovení.");
  }
  console.log("Desktop window, restricted API, native project import, interactive preview and restart verified.");
} catch (error) {
  if (process.env.GITHUB_ACTIONS === "true")
    console.log("::error title=Desktop smoke::" + String(error.message).split("\n")[0]);
  throw error;
} finally {
  await closeElectron().catch(() => {});
  await rm(root, { recursive: true, force: true }).catch(() => {});
}
