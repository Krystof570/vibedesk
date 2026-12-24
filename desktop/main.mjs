import { askCodex, cancelCodex, codexStatus, testCodex } from "./codex.mjs";
import { app, BrowserWindow, clipboard, dialog, ipcMain, safeStorage, shell, utilityProcess } from "electron";
import { randomBytes, randomInt } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectProject } from "./project.mjs";
import { agentStatus, gitStatus } from "./git.mjs";
import { providerNames, validCredential, vault } from "./vault.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const access = randomBytes(32).toString("hex");
const control = randomBytes(32).toString("hex");
let child;
let window;
let origin;
let closing = false;
let current = {};
let stored = {};
let vaultError = "";
let changing = false;
let picking = false;

const externalHosts = new Set([
  "chatgpt.com", "claude.ai", "gemini.google.com", "build.nvidia.com", "docs.nvidia.com",
  "dash.cloudflare.com", "developers.cloudflare.com", "github.com", "openrouter.ai", "aistudio.google.com", "console.groq.com",
  "ai.google.dev", "cloud.google.com", "ollama.com", "lmstudio.ai",
  "code.claude.com", "platform.claude.com", "developers.openai.com", "antigravity.google",
]);
const allowExternal = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && !url.password && externalHosts.has(url.hostname);
  } catch {
    return false;
  }
};

async function portFor(directory) {
  const file = path.join(directory, "workspace-port");
  try {
    const port = Number(await readFile(file, "utf8"));
    if (!Number.isInteger(port) || port < 32000 || port >= 53000)
      throw Error("Konfigurace portu pracovního prostoru je poškozená.");
    return port;
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    const port = randomInt(32000, 53000);
    await writeFile(file, String(port), { flag: "wx", mode: 0o600 });
    return port;
  }
}

function bootServer(directory, port) {
  const env = Object.fromEntries([
    "PATH", "SystemRoot", "SYSTEMROOT", "WINDIR", "TMP", "TEMP", "TMPDIR",
    "LANG", "LC_ALL", "SSL_CERT_FILE", "SSL_CERT_DIR",
    "OLLAMA_ENABLED", "OLLAMA_LOCAL_MODELS", "LMSTUDIO_ENABLED", "LMSTUDIO_LOCAL_MODELS",
    "LLAMACPP_ENABLED", "LLAMACPP_LOCAL_MODELS",
    "GEMINI_VERIFICATION_TOKEN", "GEMINI_KEY_RESOURCE", "GEMINI_VERIFIER_SERVICE_ACCOUNT",
  ].flatMap((key) => process.env[key] === undefined ? [] : [[key, process.env[key]]]));
  child = utilityProcess.fork(path.join(directory, "server.js"), [], {
    cwd: directory, stdio: "pipe", serviceName: "VibeDesk Local Workspace",
    env: { ...env, PORT: String(port), HOSTNAME: "127.0.0.1", NODE_ENV: "production",
      NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
      NEXT_TELEMETRY_DISABLED: "1", DESK_DESKTOP_ACCESS: access, DESK_DESKTOP_CONTROL: control },
  });
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(Error("Místní server se včas nespustil.")), 30000);
    child.stderr?.resume();
    child.stdout?.on("data", (chunk) => {
      output = (output + chunk.toString()).slice(-8000);
      if (/\bReady in\b/.test(output)) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once("exit", () => {
      clearTimeout(timer);
      reject(Error("Místní server se nespustil. Zkontroluj, zda je port " + port + " volný, a otevři aplikaci znovu. Projekty zůstaly uložené."));
      if (window && !closing) {
        dialog.showErrorBox("VibeDesk Desktop", "Místní server se zastavil. Ukonči aplikaci a otevři ji znovu.");
        app.quit();
      }
    });
  });
}

async function api(action, fields = {}) {
  const response = await fetch(origin + "/api", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(42000),
    headers: {
      "Content-Type": "application/json", Origin: origin,
      "X-VibeDesk-Desktop": access, "X-VibeDesk-Control": control,
    },
    body: JSON.stringify({ action, ...fields }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(typeof result.error === "string" ? result.error : "Místní server požadavek odmítl.");
  return result;
}

function trustedFrame(event) {
  if (!window || event.sender !== window.webContents || !event.senderFrame ||
      event.senderFrame !== window.webContents.mainFrame)
    throw Error("Tato operace vyžaduje hlavní okno VibeDesku.");
  if (new URL(event.senderFrame.url).origin !== origin)
    throw Error("Nepovolený původ desktopové operace.");
}

function register(state) {
  const handle = (name, action) => ipcMain.handle("vibedesk:" + name, (event, ...args) => {
    trustedFrame(event);
    return action(...args);
  });
  handle("info", () => ({ vaultReady: state.usable() && !vaultError, vaultError, platform: process.platform }));
  handle("codexStatus", codexStatus);
  handle("cancelCodex", cancelCodex);
  const codexProgress = (phase) => window?.webContents.send("vibedesk:progress", phase);
  const confirmCodex = (test) => async (program, length) => {
    const { response } = await dialog.showMessageBox(window, {
      type:"question", title:"Codex přes ChatGPT",
      message: test ? "Odeslat zkušební dotaz do Codexu?" : "Předat vybrané zadání do Codexu?",
      detail:program+"\n"+(test ? "Odešle se jen dotaz na slovo JAVOR bez dat projektu." : length+" znaků.")+" Spusť jen důvěryhodnou instalaci s přihlášením ChatGPT, bez dokoupených kreditů a automatického dobíjení. Úloha čerpá limit účtu.",
      buttons:["Zrušit","Odeslat do Codexu"], defaultId:0, cancelId:0,
    });
    return response===1;
  };
  handle("askCodex", (prompt) => askCodex(prompt, confirmCodex(false), codexProgress));
  handle("testCodex", () => testCodex(confirmCodex(true), codexProgress));
  handle("agentStatus", () => agentStatus());
  handle("copyHandoff", (prompt) => {
    if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 30000)
      throw Error("Přenos přijímá zadání do 30 000 znaků.");
    clipboard.writeText(prompt);
  });
  handle("openProject", async () => {
    if (picking) return null;
    picking = true;
    try {
      const result = await dialog.showOpenDialog(window, {
        title: "Vyber místní projektovou složku", properties: ["openDirectory", "dontAddToRecent"],
      });
      if (result.canceled || !result.filePaths[0]) return null;
      const { root, ...project } = await collectProject(result.filePaths[0]);
      const git = await gitStatus(root, async () => {
        const { response } = await dialog.showMessageBox(window, {
          type: "question", title: "VibeDesk Desktop",
          message: "Chceš také zkontrolovat změny v Gitu?",
          detail: root + "\nGit může podle nastavení projektu spustit další programy. Povol ho jen u důvěryhodné složky.",
          buttons: ["Pouze otevřít kopii", "Spustit Git"], defaultId: 0, cancelId: 0,
        });
        return response === 1;
      });
      return { ...project, git };
    } finally {
      picking = false;
    }
  });
  async function change(provider, credential, connect) {
    if (!providerNames.includes(provider) || (connect && (!validCredential(credential) || (provider === "Cloudflare") !== !!credential.account ||
        (provider !== "Gemini" && credential.resource !== undefined))))
      throw Error("Neplatné připojení poskytovatele.");
    if (changing) throw Error("Počkej na dokončení změny připojení.");
    changing = true;
    const before = current[provider] ?? null;
    const keep = state.usable() && !vaultError;
    try {
      const result = await api(connect ? "providerConnect" : "providerDisconnect",
        connect ? { provider, key: credential.key, account: credential.account, resource: credential.resource } : { provider });
      if (keep) {
        const next = { ...stored };
        if (connect) next[provider] = credential;
        else delete next[provider];
        try {
          await state.write(next);
          stored = next;
        } catch {
          await api("desktopRestore", { provider, credential: before });
          throw Error("Trezor se nepodařilo uložit. Původní připojení zůstalo aktivní.");
        }
      }
      if (connect) current[provider] = credential;
      else delete current[provider];
      return { ...result, stored: keep };
    } finally {
      changing = false;
    }
  }
  handle("connectProvider", (provider, credential) => change(provider, credential, true));
  handle("disconnectProvider", (provider) => change(provider, null, false));
}

function createWindow() {
  window = new BrowserWindow({
    title: "VibeDesk Desktop", width: 1440, height: 900, minWidth: 375, minHeight: 560,
    show: false, autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(here, "preload.cjs"), sandbox: true, contextIsolation: true,
      nodeIntegration: false, webviewTag: false, devTools: !app.isPackaged,
      partition: "persist:vibedesk-desktop",
    },
  });
  const { webContents } = window;
  webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  webContents.session.setPermissionCheckHandler(() => false);
  webContents.session.webRequest.onBeforeSendHeaders({ urls: [origin + "/api"] }, (details, callback) => {
    const headers = { ...details.requestHeaders };
    for (const name of Object.keys(headers)) {
      if (/^x-vibedesk-(desktop|control)$/i.test(name)) delete headers[name];
    }
    const header = Object.keys(headers).find((name) => name.toLowerCase() === "origin");
    if (details.webContentsId === webContents.id && header && headers[header] === origin)
      headers["X-VibeDesk-Desktop"] = access;
    callback({ requestHeaders: headers });
  });
  webContents.on("will-prevent-unload", (event) => {
    const choice = dialog.showMessageBoxSync(window, {
      type: "warning", title: "VibeDesk Desktop",
      message: "Některé změny ještě nejsou uložené.",
      detail: "Před zavřením počkej na uložení nebo stáhni zálohu.",
      buttons: ["Zůstat v aplikaci", "Zavřít bez uložení"], defaultId: 0, cancelId: 0,
    });
    // Electron uses preventDefault here to override the renderer's veto.
    if (choice === 1) event.preventDefault();
  });
  webContents.on("will-navigate", (event, url) => {
    if (new URL(url).origin !== origin) event.preventDefault();
  });
  webContents.on("will-attach-webview", (event) => event.preventDefault());
  webContents.setWindowOpenHandler(({ url }) => {
    if (allowExternal(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.once("ready-to-show", () => window?.show());
  window.on("closed", () => { cancelCodex(); window = undefined; });
  return window.loadURL(origin);
}

async function start() {
  const data = app.getPath("userData");
  await mkdir(data, { recursive: true, mode: 0o700 });
  const port = await portFor(data);
  origin = "http://127.0.0.1:" + port;
  const server = app.isPackaged ? path.join(process.resourcesPath, "workspace-server") : path.join(here, "../../.next/standalone");
  await bootServer(server, port);
  const state = vault(path.join(data, "provider-vault.bin"), safeStorage);
  try {
    stored = await state.read();
    for (const [provider, credential] of Object.entries(stored)) {
      await api("desktopRestore", { provider, credential });
      current[provider] = credential;
    }
  } catch (error) {
    vaultError = error instanceof Error ? error.message : "Zabezpečené klíče se nepodařilo načíst.";
  }
  register(state);
  await createWindow();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", () => { closing = true; child?.kill(); });
  app.whenReady().then(start).catch((error) => {
    dialog.showMessageBoxSync({
      type: "error", title: "VibeDesk Desktop",
      message: error instanceof Error ? error.message : "Aplikaci se nepodařilo spustit.",
      buttons: ["Zavřít"], defaultId: 0, cancelId: 0,
    });
    app.quit();
  });
}
