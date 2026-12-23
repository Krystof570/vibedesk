import { createSign } from "node:crypto";
import { z } from "zod";
import { readJson } from "../../transport";

const serviceAccount = z.object({
  client_email: z.email(),
  private_key: z.string().startsWith("-----BEGIN PRIVATE KEY-----"),
});
let cached: { token: string; until: number } | undefined;
let pending: Promise<string | undefined> | undefined;

async function exchange() {
  try {
    const account = serviceAccount.parse(JSON.parse(process.env.GEMINI_VERIFIER_SERVICE_ACCOUNT ?? ""));
    const now = Math.floor(Date.now() / 1000);
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const url = "https://oauth2.googleapis.com/token";
    const claim = encode({ alg: "RS256", typ: "JWT" }) + "." + encode({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/cloud-platform",
      aud: url,
      iat: now,
      exp: now + 600,
    });
    const signature = createSign("RSA-SHA256").update(claim).sign(account.private_key, "base64url");
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: claim + "." + signature,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const { access_token, expires_in } = z.object({
      access_token: z.string().min(12).max(4096),
      expires_in: z.number().int().min(1).max(3600),
    }).parse(await readJson(response, "Ověření identity Google Cloud"));
    cached = { token: access_token, until: Date.now() + expires_in * 1000 - 60000 };
    return access_token;
  } catch {
    return undefined;
  }
}

export async function verifierToken() {
  if (process.env.GEMINI_VERIFICATION_TOKEN) return process.env.GEMINI_VERIFICATION_TOKEN;
  if (!process.env.GEMINI_VERIFIER_SERVICE_ACCOUNT) return;
  if (cached && cached.until > Date.now()) return cached.token;
  pending ??= exchange().finally(() => { pending = undefined; });
  return pending;
}
