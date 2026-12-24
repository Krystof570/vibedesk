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

test.each([401, 403, 429, 500, 502, 503])("HTTP %s blocks repeated inference and keeps upstream details private", async (status) => {
  const access = random("diagnostics");
  const control = random("restore");
  vi.stubEnv("DESK_DESKTOP_ACCESS", access);
  vi.stubEnv("DESK_DESKTOP_CONTROL", control);
  const post = (action: string, fields: object) => POST(convert(local, action, fields, {
    "X-VibeDesk-Desktop": access, "X-VibeDesk-Control": control,
  }));
  const provider = "OpenRouter";
  const model = "example/audit:free";
  const key = "test-diagnostic-" + status;
  const chat = { provider, model, paid: false, messages: [{ role: "user", content: "Shrň přílohu." }] };
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith("/models")) return Response.json({ data: [
      { id: model, context_length: 32000, pricing: { prompt: "0", completion: "0" } },
    ] });
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(JSON.parse(String(init.body)).provider.max_price).toEqual({ prompt: 0, completion: 0, request: 0 });
    return Response.json({ error: {
      message: status === 429 ? "Rate limit exceeded: free-models-per-day" : key,
      metadata: {raw: key},
    } }, { status, headers: status === 429 ? { "Retry-After": "240" } : {} });
  });
  vi.stubGlobal("fetch", fetcher);
  try {
    expect((await post("desktopRestore", { provider, credential: {key} })).status).toBe(200);
    for (let i=0; i<3; i++) {
      const result = await post("chat", chat);
      expect(result.status).toBe(status);
      const text = await result.text();
      expect(text).not.toContain(key);
      if (status === 429) {
        expect(Number(result.headers.get("retry-after"))).toBeGreaterThan(220);
        if (!i) expect(text).toContain("Denní kvóta");
      }
    }
    expect(fetcher).toHaveBeenCalledTimes(2);
  } finally {
    await post("desktopRestore", {provider, credential:null});
  }
});

test.each([["LMStudio", 1234], ["Ollama", 11434]] as const)(
  "%s only streams the approved local model with no cloud fallback", async (provider, port) => {
    const access = random("local-" + port);
    vi.stubEnv("DESK_DESKTOP_ACCESS", access);
    const post = (action: string, fields: object) => POST(convert(local, action, fields, {
      "X-VibeDesk-Desktop": access,
    }));
    const model = "desktop-local";
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      requests.push(url);
      if (url.endsWith("/models")) return Response.json({data:[{id:model,context_length:32000}]});
      expect(init.redirect).toBe("error");
      expect(JSON.parse(String(init.body)).model).toBe(model);
      const event = {choices:[{delta:{content:"Zkušební text"},finish_reason:"stop"}]};
      return new Response("data: "+JSON.stringify(event)+"\n\ndata: [DONE]\n\n",
        { headers: {"Content-Type":"text/event-stream"} });
    });
    try {
      expect((await post("desktopLocalSelect", {provider, model, confirmedLocal:true})).status).toBe(200);
      const chat = {provider, model, paid:false, messages:[{role:"user",content:"Zkouška"}]};
      expect((await post("chat", {...chat,paid:true})).status).toBe(403);
      const result = await post("chat", chat);
      const text = await result.text();
      expect(text).toContain("Zkušební text");
      expect(text).toContain("[DONE]");
      expect(requests).toEqual(["models","models","chat/completions"].map(path => "http://127.0.0.1:"+port+"/v1/"+path));
    } finally {
      await post("desktopLocalSelect", {provider,model:null});
    }
  },
);

test("NVIDIA requires session credentials, explicit prototype consent and the current catalog",async()=>{
  const access=random("dev");const control=random("dev-control");
  vi.stubEnv("DESK_DESKTOP_ACCESS",access);vi.stubEnv("DESK_DESKTOP_CONTROL",control);
  const post=(action:string,data:object)=>POST(convert(local,action,data,{"X-VibeDesk-Desktop":access,"X-VibeDesk-Control":control}));
  const model="nvidia/nemotron-test",provider="NVIDIA";
  let calls=0;
  vi.stubGlobal("fetch",async(url:string,init:RequestInit)=>{
    expect(init.redirect).toBe("error");
    if(url.endsWith("/models"))return Response.json({data:[{id:model}]});
    expect(url).toBe("https://integrate.api.nvidia.com/v1/chat/completions");
    calls++;
    return new Response('data: {"choices":[{"delta":{"content":"Test"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',{headers:{"content-type":"text/event-stream"}});
  });
  const chat={provider,model,paid:false,mode:"ASK",messages:[{role:"user",content:"Test"}]};
  try{
    expect((await post("providerConnect",{provider,key:"nvapi-"+random("mock")})).status).toBe(200);
    expect((await post("chat",chat)).status).toBe(403);
    const dev={...chat,access:"development",confirmedPrototype:true};
    expect((await post("chat",{...dev,paid:true})).status).toBe(403);
    expect((await post("chat",{...dev,model:model+"-missing"})).status).toBe(404);
    expect(await (await post("chat",dev)).text()).toContain("[DONE]");
    expect(calls).toBe(1);
  }finally{await post("providerDisconnect",{provider})}
});
test("Cloudflare catalog is account-scoped and does not authorize billable calls",async()=>{
  const account="a".repeat(32);
  const p=providers({Cloudflare:{key:random("cf"),account}}).find(x=>x.name==="Cloudflare")!;
  vi.stubGlobal("fetch",async(url:URL)=>{
    expect(url.pathname).toBe("/client/v4/accounts/"+account+"/ai/models/search");
    return Response.json({success:true,result:[{name:"@cf/test"}]});
  });
  expect(p.generationBlocked).toBe(true);
  expect(await catalog(p)).toMatchObject([{id:"@cf/test",free:false}]);
});
