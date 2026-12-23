import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";
import { z } from "zod";
import { NextResponse, type NextRequest } from "next/server";
import { googleAccount, googleConfig, setLogin } from "./auth-session";
import { openSessionValue, sealSessionValue } from "./provider-session";
import { readJson } from "../../transport";

const name = "desk-google-pkce";
const bind = "vibedesk-google-pkce-v1:";
const lifetime = 600;
const format = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const flowSchema = z.object({ state: format, nonce: format, verifier: format, expires: z.number() });
type Flow = z.infer<typeof flowSchema>;
type Config = NonNullable<ReturnType<typeof googleConfig>>;
const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"), {
  timeoutDuration: 8000,
  [customFetch]: (input, config) => fetch(input, { ...config, redirect: "error" }),
});

function setFlow(response: NextResponse, origin: string, flow?: Flow) {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.set(name, flow ? sealSessionValue(flow, bind + origin) : "", {
    httpOnly: true, secure: true, sameSite: "lax", path: "/api/google", maxAge: flow ? lifetime : 0,
  });
  return response;
}

export function startGoogle(config: Config) {
  const flow = {
    state: randomBytes(32).toString("base64url"), nonce: randomBytes(32).toString("base64url"),
    verifier: randomBytes(32).toString("base64url"), expires: Date.now() + lifetime * 1000,
  };
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId, response_type: "code", redirect_uri: config.origin + "/api/google/callback",
    scope: "openid email", state: flow.state, nonce: flow.nonce,
    code_challenge_method: "S256", code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    prompt: "select_account",
  }).toString();
  return setFlow(NextResponse.json({ url: url.toString() }), config.origin, flow);
}

export async function finishGoogle(request: NextRequest) {
  const config = googleConfig();
  if (!config || request.headers.get("host") !== new URL(config.origin).host)
    return NextResponse.json({ error: "Nepovolená návratová adresa." }, { status: 403 });

  const failure = (reason: "nedokonceno" | "ucet") => setFlow(
    NextResponse.redirect(config.origin + "/?google=" + reason, 303), config.origin,
  );
  const parsed = flowSchema.safeParse(openSessionValue(request.cookies.get(name)?.value, bind + config.origin));
  const query = request.nextUrl.searchParams;
  const code = query.get("code");
  if (!parsed.success || parsed.data.expires <= Date.now() || parsed.data.state !== query.get("state") ||
      query.getAll("state").length !== 1 || query.getAll("code").length !== 1 ||
      !code || !/^[\x21-\x7e]{8,1024}$/.test(code) || query.has("error")) return failure("nedokonceno");

  try {
    const reply = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code", code, code_verifier: parsed.data.verifier,
        redirect_uri: config.origin + "/api/google/callback",
        client_id: config.clientId, client_secret: config.clientSecret,
      }),
    });
    const data = z.object({ id_token: z.string().min(20).max(8192) }).parse(await readJson(reply, "Přihlášení Google"));
    const { payload } = await jwtVerify(data.id_token, keys, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: config.clientId, algorithms: ["RS256"], requiredClaims: ["iss", "aud", "exp", "sub", "nonce"],
    });
    if (payload.nonce !== parsed.data.nonce || typeof payload.sub !== "string" ||
        !payload.sub || (payload.azp !== undefined && payload.azp !== config.clientId)) return failure("nedokonceno");
    if (payload.email_verified !== true || typeof payload.email !== "string" ||
        !config.approved.includes(payload.email.toLowerCase())) return failure("ucet");
    const result = setFlow(NextResponse.redirect(config.origin + "/", 303), config.origin);
    return setLogin(result, request, { key: config.signingKey, account: googleAccount(config.origin, payload.sub) });
  } catch {
    return failure("nedokonceno");
  }
}
