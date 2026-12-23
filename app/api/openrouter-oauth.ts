import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { NextResponse, type NextRequest } from "next/server";
import { openSessionValue, personalKeysAvailable, providerCredential, sealSessionValue, setCredential } from "./provider-session";
import { readJson, ResponseError } from "../../transport";

const name = "desk-openrouter-pkce";
const bind = "vibedesk-openrouter-pkce-v1:";
const digest = (value: string) => createHash("sha256").update(value).digest("base64url");
const code = z.string().regex(/^[A-Za-z0-9._~+\/=-]{8,512}$/);
const flowSchema = z.object({
  state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  verifier: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  session: z.string(),
  expires: z.number(),
  code: code.optional(),
});
type Flow = z.infer<typeof flowSchema>;
const maxAge = 600;

export function oauthOrigin() {
  const origin = process.env.DESK_ORIGIN;
  if (!origin || !personalKeysAvailable()) return;
  try {
    const url = new URL(origin);
    if (url.protocol === "https:" && url.origin === origin) return origin;
  } catch { /* Invalid HTTPS origin. */ }
}

function flowCookie(response: NextResponse, origin: string, flow?: Flow) {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.set(name, flow ? sealSessionValue(flow, bind + origin) : "", {
    httpOnly: true, secure: true, sameSite: "lax", path: "/api", maxAge: flow ? maxAge : 0,
  });
  return response;
}

function readFlow(request: NextRequest, origin: string) {
  const flow = flowSchema.safeParse(openSessionValue(request.cookies.get(name)?.value, bind + origin));
  if (flow.success && flow.data.expires > Date.now()) return flow.data;
}

export function startOAuth(origin: string, session: string) {
  const flow = {
    state: randomBytes(32).toString("base64url"),
    verifier: randomBytes(32).toString("base64url"),
    session: digest(session),
    expires: Date.now() + maxAge * 1000,
  };
  const url = new URL("https://openrouter.ai/auth");
  url.searchParams.set("callback_url", origin + "/api/openrouter/" + flow.state);
  url.searchParams.set("code_challenge", digest(flow.verifier));
  url.searchParams.set("code_challenge_method", "S256");
  return flowCookie(NextResponse.json({ url: url.toString() }), origin, flow);
}

export function oauthCallback(request: NextRequest, state: string) {
  const origin = oauthOrigin();
  if (!origin || request.headers.get("host") !== new URL(origin).host)
    return NextResponse.json({ error: "Nepovolená návratová adresa." }, { status: 403 });
  const flow = readFlow(request, origin);
  const grant = code.safeParse(request.nextUrl.searchParams.get("code"));
  const valid = flow && !flow.code && state === flow.state && grant.success &&
    request.nextUrl.searchParams.getAll("code").length === 1;
  const response = NextResponse.redirect(origin + "/?openrouter=" + (valid ? "return" : "cancelled"), 303);
  return flowCookie(response, origin, valid ? { ...flow, code: grant.data } : undefined);
}

export async function finishOAuth(request: NextRequest, origin: string, session: string) {
  const flow = readFlow(request, origin);
  if (!flow?.code || flow.session !== digest(session)) {
    return flowCookie(NextResponse.json({ error: "Připojení vypršelo nebo patří jiné relaci." }, { status: 403 }), origin);
  }
  try {
    const response = await fetch("https://openrouter.ai/api/v1/auth/keys", {
      method: "POST", redirect: "error", cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: flow.code, code_verifier: flow.verifier, code_challenge_method: "S256" }),
      signal: AbortSignal.timeout(12000),
    });
    const data = await readJson(response, "OpenRouter");
    const credential = providerCredential.parse({ key: data.key });
    const connected = flowCookie(NextResponse.json({ ok: true }), origin);
    setCredential(connected, session, "OpenRouter", credential);
    return connected;
  } catch (error) {
    const status = error instanceof ResponseError && error.status === 429 ? 429 : 502;
    return flowCookie(NextResponse.json({ error: "OpenRouter připojení nedokončil. Zkus ověření znovu nebo vlož API klíč." }, { status }), origin);
  }
}
