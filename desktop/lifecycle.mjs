// Windows CI only. This profile belongs to the disposable runner.
import { _electron as electron, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";

const [mode, profile, expectedVersion] = process.argv.slice(2);
if (
  !["seed", "verify"].includes(mode) ||
  !profile ||
  !expectedVersion ||
  process.platform !== "win32" ||
  process.env.AUDIT_RUNNER !== "github-hosted"
)
  throw Error("Tento test vyžaduje čistý Windows runner.");
const executablePath = process.env.VIBEDESK_ELECTRON;
const draft = "Podklady k předání projektu • Žluťoučký kůň";
const launch = () =>
  electron.launch({
    executablePath,
    args: ["--user-data-dir=" + profile],
    chromiumSandbox: true,
    timeout: 45000,
  });
let instance;
async function open() {
  instance = await launch();
  const view = await instance.firstWindow({ timeout: 45000 });
  view.setDefaultTimeout(15000);
  await expect(view.locator("footer")).toContainText("Uloženo lokálně", {
    timeout: 25000,
  });
  const port = await readFile(path.join(profile, "workspace-port"), "utf8");
  expect(new URL(view.url()).origin).toBe("http://127.0.0.1:" + port);
  expect(await instance.evaluate(({ app }) => app.getVersion())).toBe(
    expectedVersion,
  );
  return view;
}
try {
  if (mode === "seed") {
    const view = await open();
    await view.getByRole("button", { name: "Začít bez připojení" }).click();
    await view.locator(".box textarea").fill(draft);
    await expect(view.locator("footer")).toContainText("Uloženo lokálně");
    console.log("Uložena práce před aktualizací", expectedVersion);
  } else {
    const view = await open();
    await expect(view.locator(".box textarea")).toHaveValue(draft);
    console.log("Obnovený profil po aktualizaci", expectedVersion);
    const server = await instance.evaluate(({ app, dialog }) => {
      // Avoid blocking CI on the native notification after the simulated fault.
      dialog.showErrorBox = () => {};
      return app
        .getAppMetrics()
        .find(
          (m) =>
            m.type === "Utility" &&
            [m.name, m.serviceName].includes("VibeDesk Local Workspace"),
        )?.pid;
    });
    if (!Number.isSafeInteger(server) || server < 1)
      throw Error("Chybí místní server.");
    const closed = instance.waitForEvent("close", { timeout: 20000 });
    process.kill(server);
    await closed;
    instance = undefined;
    const restarted = await open();
    await expect(restarted.locator(".box textarea")).toHaveValue(draft);
    console.log(
      "Po pádu místního serveru a novém startu zůstal koncept zachován.",
    );
  }
} finally {
  await instance?.close();
}
