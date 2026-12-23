import { afterEach, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { POST } from "../app/api/route";
import { oauthCallback } from "../app/api/openrouter-oauth";
import { catalog, providers } from "../providers";

const local = "http://127.0.0.1:32123";
const hosted = "https://desk.example.invalid";
const random = (part: string) => createHash("sha256").update("test-" + part).digest("hex");
const convert = (origin: string, action: string, fields: object, headers: HeadersInit = {}) =>
  new NextRequest(origin + "/api", {
    method: "POST",
    headers: {
      "Content-Type": "application/json", Origin: origin, Host: new URL(origin).host, ...headers,
    },
    body: JSON.stringify({ action, ...fields }),
  });
const extract = (response: Response, prefix: string) =>
  response.headers.getSetCookie().find((entry) => entry.startsWith(prefix + "="))!.split(";", 1)[0];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("desktop refuses untrusted loopback clients and only native control can restore a key", async () => {
  const access = random("access");
  const control = random("control");
  vi.stubEnv("DESK_DESKTOP_ACCESS", access);
  vi.stubEnv("DESK_DESKTOP_CONTROL", control);
  const post = (action: string, fields = {}, headers = {}) => POST(convert(local, action, fields, headers));
  expect((await post("status")).status).toBe(403);
  const native = { "X-VibeDesk-Desktop": access };
  expect(await (await post("status", {}, native)).json()).toMatchObject({ desktop: true, auth: true });
  const provider = { provider: "OpenRouter", credential: { key: "fake-key-only-for-native-control" } };
  expect((await post("desktopRestore", provider, native)).status).toBe(403);
  expect((await post("desktopRestore", provider, { ...native, "X-VibeDesk-Control": control })).status).toBe(200);
  const status = await (await post("status", {}, native)).json();
  expect(status.ai).toBe(true);
  expect(JSON.stringify(status)).not.toContain(provider.credential.key);
  expect((await post("desktopRestore", { ...provider, credential: null }, { ...native, "X-VibeDesk-Control": control })).status).toBe(200);
});

test("native model discovery uses fixed loopback, hides cloud models and requires selection consent", async () => {
  vi.stubEnv("DESK_DESKTOP_ACCESS", random("local"));
  const native = { "X-VibeDesk-Desktop": random("local") };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect(url).toBe("http://127.0.0.1:11434/v1/models");
    expect(init.redirect).toBe("error");
    return Response.json({ data: [
      { id: "local:latest", context_length: 16000 },
      { id: "remote:cloud" },
      { id: "remote-masquerade", remote_host: "provider.invalid" },
    ] });
  });
  const post = (action: string, fields: object) => POST(convert(local, action, fields, native));
  expect(await (await post("desktopLocalModels", { provider: "Ollama", url: "http://elsewhere.invalid" })).json())
    .toEqual([{ id: "local:latest", name: "local:latest", context_length: 16000 }]);
  expect((await post("desktopLocalSelect", { provider: "Ollama", model: "local:latest" })).status).toBe(403);
  expect((await post("desktopLocalSelect", { provider: "Ollama", model: "local:latest", confirmedLocal: true })).status).toBe(200);
  expect(await (await post("models", { provider: "Ollama" })).json()).toMatchObject([{ id: "local:latest", free: true }]);
  await post("desktopLocalSelect", { provider: "Ollama", model: null });
});

test("OpenRouter PKCE binds the callback to state and the original signed web session", async () => {
  const password = "only-fake-test-protection";
  vi.stubEnv("DESK_ORIGIN", hosted);
  vi.stubEnv("DESK_PASSWORD", password);
  vi.stubEnv("DESK_SESSION_SECRET", random("envelope"));
  const login = await POST(convert(hosted, "login", { password }));
  const cookie = extract(login, "desk");
  const second = extract(await POST(convert(hosted, "login", { password })), "desk");
  const start = await POST(convert(hosted, "openRouterOAuthStart", {}, { Cookie: cookie }));
  const pending = extract(start, "desk-openrouter-pkce");
  expect(start.headers.get("set-cookie")).toMatch(/HttpOnly.*SameSite=lax/i);
  const authorization = new URL((await start.json()).url);
  expect(authorization.origin + authorization.pathname).toBe("https://openrouter.ai/auth");
  const route = new URL(authorization.searchParams.get("callback_url")!);
  expect(route.origin).toBe(hosted);
  route.searchParams.set("code", "fake-single-use-code");
  const request = new NextRequest(route, { headers: { Host: new URL(hosted).host, Cookie: pending } });
  expect(oauthCallback(request, "wrong").headers.get("location")).toBe(hosted + "/?openrouter=cancelled");
  const result = oauthCallback(request, route.pathname.split("/").at(-1)!);
  const grant = extract(result, "desk-openrouter-pkce");
  expect(result.headers.get("location")).toBe(hosted + "/?openrouter=return");
  expect(grant).not.toContain("fake-single-use-code");
  const upstream = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe("https://openrouter.ai/api/v1/auth/keys");
    const body = JSON.parse(String(init.body));
    expect(body.code_challenge_method).toBe("S256");
    const digest = createHash("sha256").update(body.code_verifier).digest("base64url");
    expect(digest).toBe(authorization.searchParams.get("code_challenge"));
    return Response.json({ key: "mock-provider-key-after-exchange" });
  });
  vi.stubGlobal("fetch", upstream);
  const post = (auth: string) => POST(convert(hosted, "openRouterOAuthFinish", {}, { Cookie: auth + "; " + grant }));
  expect((await post(second)).status).toBe(403);
  expect(upstream).not.toHaveBeenCalled();
  const finished = await post(cookie);
  expect(finished.status).toBe(200);
  expect(extract(finished, "desk-ai-openrouter")).not.toContain("mock-provider-key-after-exchange");
  expect(upstream).toHaveBeenCalledOnce();
});

test("custom catalogs never fetch internal addresses and Anthropic diagnostics never authorize inference", async () => {
  vi.stubEnv("CUSTOM_API_KEY", "fictional-custom-key-for-test");
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe("https://api.anthropic.com/v1/models?limit=100");
    const headers = new Headers(init.headers);
    expect(headers.get("anthropic-version")).toBe("2023-06-01");
    expect(headers.get("x-api-key")).toBe("anthropic-sdk-test-only-credential");
    return Response.json({ data: [{ id: "mock-claude", display_name: "Test Claude" }] });
  });
  vi.stubGlobal("fetch", fetcher);
  for (const host of ["127.0.0.1", "0x7f000001", "169.254.169.254", "10.1.2.3", "[::1]", "external.example.invalid"]) {
    vi.stubEnv("CUSTOM_BASE_URL", "https://" + host + "/v1");
    await expect(catalog(providers().find(({ name }) => name === "Custom")!)).rejects.toThrow("veřejnou IPv4");
  }
  expect(fetcher).not.toHaveBeenCalled();
  const anthropic = providers({ Anthropic: { key: "anthropic-sdk-test-only-credential" } })
    .find(({ name }) => name === "Anthropic")!;
  expect(anthropic.generationBlocked).toBe(true);
  expect(await catalog(anthropic)).toMatchObject([{ id: "mock-claude", free: false }]);
});
