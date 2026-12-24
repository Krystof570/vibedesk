import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const personalProviders = ["OpenRouter", "Groq", "Gemini", "Anthropic", "NVIDIA", "Cloudflare"] as const;
export type PersonalProvider = (typeof personalProviders)[number];
export const personalProvider = z.enum(personalProviders);
export const providerCredential = z.object({
  key: z.string().trim().min(12).max(512).regex(/^[A-Za-z0-9._~+\/=-]+$/),
  account: z.string().regex(/^[a-f0-9]{32}$/).optional(),
  resource: z.string().max(180).regex(/^projects\/\d+\/locations\/global\/keys\/[\w-]+$/).optional(),
});
export type ProviderCredential = z.infer<typeof providerCredential>;
const lifetime = 8 * 60 * 60;
const localKey = randomBytes(32);

function encryptionKey() {
  const value = process.env.DESK_SESSION_SECRET;
  if (value && /^[a-fA-F0-9]{64}$/.test(value)) return Buffer.from(value, "hex");
  if (!process.env.DESK_ORIGIN && !process.env.VERCEL && !value) return localKey;
}

export const personalKeysAvailable = () => !!encryptionKey();
const cookieName = (name: PersonalProvider) => "desk-ai-" + name.toLowerCase();
const authData = (session: string, name: PersonalProvider) => "vibedesk-ai-v1:" + name + ":" + session;

export function sealSessionValue(value: unknown, binding: string) {
  const key = encryptionKey();
  if (!key) throw Error("Relace pro klíče není nastavená.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(binding));
  const data = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

export function openSessionValue(value: string | undefined, binding: string): unknown {
  const key = encryptionKey();
  if (!key || !value || value.length > 3000) return;
  try {
    const sealed = Buffer.from(value, "base64url");
    const cipher = createDecipheriv("aes-256-gcm", key, sealed.subarray(0, 12));
    cipher.setAAD(Buffer.from(binding));
    cipher.setAuthTag(sealed.subarray(12, 28));
    const plain = Buffer.concat([cipher.update(sealed.subarray(28)), cipher.final()]);
    return JSON.parse(plain.toString("utf8"));
  } catch {
    return undefined;
  }
}

export function credentials(req: NextRequest, session: string) {
  const result: Partial<Record<PersonalProvider, ProviderCredential>> = {};
  for (const name of personalProviders) {
    const cookie = req.cookies.get(cookieName(name))?.value;
    const entry = providerCredential.safeParse(openSessionValue(cookie, authData(session, name)));
    if (entry.success) result[name] = entry.data;
  }
  return result;
}

export function setCredential(
  response: NextResponse,
  session: string,
  name: PersonalProvider,
  credential?: ProviderCredential,
) {
  const value = credential ? sealSessionValue(credential, authData(session, name)) : "";
  response.cookies.set(cookieName(name), value, {
    sameSite: "strict", httpOnly: true, secure: !!process.env.DESK_ORIGIN,
    path: "/api", maxAge: credential ? lifetime : 0,
  });
}
