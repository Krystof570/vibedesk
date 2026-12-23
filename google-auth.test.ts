import { afterEach, expect, test, vi } from "vitest";
import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { NextRequest } from "next/server";
import { POST } from "./app/api/route";
import { finishGoogle } from "./app/api/google-auth";

const origin = "https://desk.example.invalid";
const host = new URL(origin).host;
const office = "owner-oauth@desk.example.invalid";
const visitor = "second-oauth@desk.example.invalid";
const clientId = "test-client.apps.googleusercontent.com";
const demoPassword = "web-login-test-fixture";
const signIn = (action: string, fields: object = {}, cookie = "") => POST(new NextRequest(origin + "/api", {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: origin, Host: host, Cookie: cookie },
  body: JSON.stringify({ action, ...fields }),
}));
const cookie = (res: Response, prefix: string) =>
  res.headers.getSetCookie().find((value) => value.startsWith(prefix + "="))!.split(";", 1)[0];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("Google verifies the provider signature, nonce, intended client and allowlist, and keeps password as a backup", async () => {
  vi.stubEnv("DESK_ORIGIN", origin);
  vi.stubEnv("DESK_PASSWORD", demoPassword);
  vi.stubEnv("DESK_SESSION_SECRET", "91".repeat(32));
  vi.stubEnv("DESK_GOOGLE_CLIENT_ID", clientId);
  vi.stubEnv("DESK_GOOGLE_CLIENT_SECRET", "oauth-test-only-client");
  vi.stubEnv("DESK_GOOGLE_ALLOWED_EMAILS", office + ", " + visitor);
  vi.stubEnv("DESK_SHARE_SERVER_AI", "1");
  vi.stubEnv("OPENROUTER_API_KEY", "old-shared-server-fixture");
  vi.stubEnv("GITHUB_DESK_TOKEN", "old-shared-github-fixture");
  let email = office, sub = "account-001", nonce = "", aud = clientId, challenge = "";
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const encoded = { ...await exportJWK(publicKey), kid: "google-test-signing", alg: "RS256" };
  const upstream = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url) === "https://www.googleapis.com/oauth2/v3/certs") return Response.json({ keys: [encoded] });
    expect(String(url)).toBe("https://oauth2.googleapis.com/token");
    expect(init?.redirect).toBe("error");
    const body = new URLSearchParams(String(init?.body));
    expect(body.get("redirect_uri")).toBe(origin + "/api/google/callback");
    const hashed = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.get("code_verifier")!));
    expect(Buffer.from(hashed).toString("base64url")).toBe(challenge);
    const id_token = await new SignJWT({ nonce, email, email_verified: true })
      .setIssuer("https://accounts.google.com").setAudience(aud).setSubject(sub)
      .setExpirationTime("5m").setProtectedHeader({ alg: "RS256", kid: encoded.kid }).sign(privateKey);
    return Response.json({ id_token, access_token: "unused-test-only-access-token" });
  });
  vi.stubGlobal("fetch", upstream);

  async function callback(validState = true, validNonce = true) {
    const start = await signIn("googleLoginStart");
    const url = new URL((await start.json()).url);
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("scope")).toBe("openid email");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(start.headers.get("set-cookie")).toMatch(/Secure.*HttpOnly.*SameSite=lax/i);
    const callback = new URL(url.searchParams.get("redirect_uri")!);
    callback.searchParams.set("code", "test-callback-code");
    callback.searchParams.set("state", validState ? url.searchParams.get("state")! : "wrong");
    nonce = validNonce ? url.searchParams.get("nonce")! : "wrong";
    challenge = url.searchParams.get("code_challenge")!;
    return finishGoogle(new NextRequest(callback, {
      headers: { Host: host, Cookie: cookie(start, "desk-google-pkce") },
    }));
  }

  expect((await callback(false)).headers.get("location")).toBe(origin + "/?google=nedokonceno");
  expect(upstream).not.toHaveBeenCalled();
  expect((await callback(true, false)).headers.get("location")).toBe(origin + "/?google=nedokonceno");
  aud = "different.apps.googleusercontent.com";
  expect((await callback()).headers.get("location")).toBe(origin + "/?google=nedokonceno");
  aud = clientId;
  email = "not-allowed@desk.example.invalid";
  expect((await callback()).headers.get("location")).toBe(origin + "/?google=ucet");
  email = office;
  const firstLogin = await callback();
  const first = cookie(firstLogin, "desk");
  expect(firstLogin.headers.get("location")).toBe(origin + "/");
  expect(firstLogin.headers.get("set-cookie")).not.toContain("unused-test-only-access-token");
  const one = await (await signIn("status", {}, first)).json();
  expect(one).toMatchObject({ auth: true, ai: false, git: false, googleLogin: true, passwordLogin: true });
  expect(one.account).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(one)).not.toContain(office);
  email = visitor;
  sub = "account-002";
  const second = cookie(await callback(), "desk");
  const two = await (await signIn("status", {}, second)).json();
  expect(two.account).not.toBe(one.account);

  const password = cookie(await signIn("login", { password: demoPassword }), "desk");
  const fallback = await (await signIn("status", {}, password)).json();
  expect(fallback).toMatchObject({ auth: true, ai: true, git: true });
  expect(fallback.account).toBeUndefined();
  vi.stubEnv("DESK_GOOGLE_ALLOWED_EMAILS", visitor);
  expect(await (await signIn("status", {}, first)).json()).toMatchObject({ auth: false, ai: false });
});
