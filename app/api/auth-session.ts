import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { personalProviders, setCredential } from "./provider-session";

const lifetime = 8 * 60 * 60;
const hex = /^[a-f0-9]{64}$/;
const email = /^[^@\s,]+@[^@\s,]+\.[^@\s,]+$/;
const sign = (key: string, value: string) => createHmac("sha256", key).update(value).digest("hex");

function equal(a: string, b: string) {
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

export function googleConfig() {
  const origin = process.env.DESK_ORIGIN ?? "";
  const clientId = process.env.DESK_GOOGLE_CLIENT_ID ?? "";
  const clientSecret = process.env.DESK_GOOGLE_CLIENT_SECRET ?? "";
  const sessionSecret = process.env.DESK_SESSION_SECRET ?? "";
  const approved = [...new Set((process.env.DESK_GOOGLE_ALLOWED_EMAILS ?? "").split(",")
    .map((value) => value.trim().toLowerCase()).filter(Boolean))].sort();
  if (!clientId.endsWith(".apps.googleusercontent.com") || !clientSecret ||
      !/^[a-f0-9]{64}$/i.test(sessionSecret) || !approved.length || approved.some((address) => !email.test(address))) return;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" || url.origin !== origin) return;
  } catch { return; }
  return {
    origin, clientId, clientSecret, approved,
    signingKey: sign(sessionSecret, JSON.stringify(["vibedesk-google-v1", origin, clientId, approved])),
  };
}

export function authenticatedSession(request: NextRequest, password: string, google?: ReturnType<typeof googleConfig>) {
  const cookie = request.cookies.get("desk")?.value;
  if (!cookie || cookie.length > 240) return;
  const [expires, signature, nonce, account, ...extra] = cookie.split(".");
  if (!/^\d{10,16}$/.test(expires) || +expires <= Date.now() ||
      !hex.test(signature ?? "") || extra.length) return;
  if (account) {
    if (!google || !hex.test(account) || !/^[a-f0-9-]{36}$/.test(nonce ?? "") ||
        !equal(signature, sign(google.signingKey, [expires, nonce, account].join(".")))) return;
    return { cookie, nonce, account, expires: +expires };
  }
  if (password.length < 16 || !equal(signature, sign(password, nonce ? expires + "." + nonce : expires))) return;
  return { cookie, nonce: nonce || signature, account: undefined, expires: +expires };
}

export function matchesPassword(expected: string, entered: unknown) {
  return typeof entered === "string" && entered.length <= 2048 &&
    equal(sign(expected, entered), sign(expected, expected));
}

export function googleAccount(origin: string, subject: string) {
  return createHash("sha256").update(JSON.stringify([origin, "google", subject])).digest("hex");
}

export function setLogin(response: NextResponse, request: NextRequest, login?: { key: string; account?: string }) {
  const expires = String(Date.now() + lifetime * 1000);
  const nonce = randomUUID();
  const suffix = login?.account ? "." + login.account : "";
  const value = login ? expires + "." + sign(login.key, expires + "." + nonce + suffix) + "." + nonce + suffix : "";
  response.cookies.set("desk", value, {
    sameSite: "strict", httpOnly: true, secure: !!process.env.DESK_ORIGIN,
    path: "/", maxAge: login ? lifetime : 0,
  });
  for (const name of personalProviders) setCredential(response, request.cookies.get("desk")?.value ?? "", name);
  return response;
}
