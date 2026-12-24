import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { handoff } from "./handoff-template.mjs";
const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
);
let revision = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
if (!revision) {
  try {
    revision = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    revision = "nezjištěn";
  }
}
if (!/^[a-f0-9]{7,40}$/.test(revision)) {
  if (process.env.GITHUB_ACTIONS || process.env.VERCEL_GIT_COMMIT_SHA)
    throw Error("Neplatný commit sestavení");
  revision = "nezjištěn";
}
const check = handoff("Zkouška", version, revision);
if (
  !version ||
  !check.startsWith("# VibeDesk " + version + " ") ||
  !check.includes("Commit sestavení " + revision + "\n")
)
  throw Error("Chybná metadata zadání");
export default {
  env: {
    NEXT_PUBLIC_VIBEDESK_REVISION: revision,
    NEXT_PUBLIC_VIBEDESK_VERSION: version,
  },
  ...(process.env.VIBEDESK_DESKTOP_BUILD === "1"
    ? { output: "standalone" }
    : {}),
  devIndicators: false,
  experimental: { cpus: 2 },
  async headers() {
    return [
      {
        source: "/api",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; object-src 'none'; worker-src 'self' blob:; base-uri 'none'; connect-src 'self' ws: wss:; img-src 'self' data: blob:",
          },
        ],
      },
    ];
  },
};
