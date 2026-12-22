import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const port = Number(process.env.VIBEDESK_E2E_PORT ?? 3044);
const local = "http://127.0.0.1:" + port;
export default defineConfig({
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: local,
    launchOptions: {
      executablePath: [
        process.env.VIBEDESK_CHROMIUM,
        "/usr/bin/chromium",
        "/opt/pw-browsers/chromium",
      ].find((path) => path && existsSync(path)),
    },
  },
  webServer: {
    command: "npm start -- --hostname 127.0.0.1 --port " + port,
    url: local,
    reuseExistingServer: true,
  },
});
