import { afterEach, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./app/api/route";
import { checkCircuit, recordCircuit } from "./app/api/provider-circuit";
import { routedEvents } from "./app/ai-routing";
import { providers } from "./providers";
import { events, ResponseError } from "./transport";

const origin = "https://desk.example.invalid";
const password = "test-desk-password-for-isolation";
const model = "example/model:free";
const input = [{ role: "user", content: "Zachovej mobilní navigaci." }];
const catalogue = () => Response.json({
  data: [{ id: model, context_length: 32000, pricing: { prompt: "0", completion: "0" } }],
});
const done = (content: string) => "data: " + JSON.stringify({
  choices: [{ delta: { content }, finish_reason: "stop" }],
}) + "\n\ndata: [DONE]\n\n";
const sse = (body: string) => new Response(body, {
  headers: { "Content-Type": "text/event-stream" },
});

function call(action: string, fields: object = {}, cookie = "", site = origin) {
  return POST(new NextRequest(origin + "/api", {
    method: "POST",
    headers: { origin: site, "content-type": "application/json", cookie },
    body: JSON.stringify({ action, ...fields }),
  }));
}
const issued = (response: Response, name: string) =>
  response.headers.getSetCookie().find((line) => line.startsWith(name + "="));

async function login() {
  vi.stubEnv("DESK_ORIGIN", origin);
  vi.stubEnv("DESK_PASSWORD", password);
  vi.stubEnv("DESK_SESSION_SECRET", "42".repeat(32));
  const result = await call("login", { password });
  expect(result.status).toBe(200);
  return issued(result, "desk")!.split(";", 1)[0];
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("personal credentials are confidential, secure, session-bound, replaceable and removable", async () => {
  const key = "session-key-A-fictional";
  const replacement = "replacement-key-B-fictional";
  let expectedKey = key;
  vi.stubEnv("OPENROUTER_API_KEY", "shared-key-needs-consent");
  const owner = await login();
  const other = await login();
  const verified = vi.fn(async (_url: string, init: RequestInit) => {
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer " + expectedKey);
    return Response.json({ data: { label: key } });
  });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/key")) return verified(url, init);
    expect(url).toBe("https://openrouter.ai/api/v1/models");
    return catalogue();
  });
  const action = { provider: "OpenRouter", key };
  expect((await call("providerConnect", action)).status).toBe(401);
  expect((await call("providerConnect", action, owner, "https://other.invalid")).status).toBe(403);
  const rejected = await call("providerConnect", { ...action, key: "bad key" }, owner);
  expect(rejected.status).toBe(400);
  expect(verified).not.toHaveBeenCalled();
  const initial = await (await call("status", {}, owner)).json();
  expect(initial.ai).toBe(false);
  const connected = await call("providerConnect", action, owner);
  expect(await connected.json()).toEqual({ models: 1, free: 1 });
  const header = connected.headers.get("set-cookie")!;
  expect(header).toContain("HttpOnly");
  expect(header).toContain("SameSite=strict");
  expect(header).toContain("Secure");
  expect(header).toContain("Path=/api");
  expect(header).not.toContain(key);
  const sealed = header.split(";", 1)[0];
  const cookie = owner + "; " + sealed;
  const a = await (await call("status", {}, cookie)).json();
  const b = await (await call("status", {}, other + "; " + sealed)).json();
  expect(a.providers).toContainEqual({ name: "OpenRouter", env: "OPENROUTER", enabled: true, source: "session" });
  expect(b.ai).toBe(false);
  expect(JSON.stringify(a)).not.toContain(key);
  const name = "desk-ai-openrouter";
  expectedKey = replacement;
  const updated = await call("providerConnect", { ...action, key: replacement }, cookie);
  const replacedCookie = owner + "; " + issued(updated, name)!.split(";", 1)[0];
  expect((await call("providerTest", { provider: "OpenRouter" }, replacedCookie)).status).toBe(200);
  const removed = await call("providerDisconnect", action, replacedCookie);
  expect(issued(removed, name)).toMatch(/Max-Age=0/i);
  expect((await (await call("status", {}, owner)).json()).ai).toBe(false);
  const logout = await call("logout", {}, replacedCookie);
  expect(issued(logout, name)).toMatch(/Max-Age=0/i);
  expect((await call("chat", { model, paid: false, messages: input }, other + "; " + sealed)).status).toBe(401);
});

test("an invalid upstream key never overwrites the active cookie", async () => {
  const cookie = await login();
  const key = "invalid-key-should-be-secret";
  vi.stubGlobal("fetch", async () => Response.json({ error: { message: key } }, { status: 401 }));
  const result = await call("providerConnect", { provider: "OpenRouter", key }, cookie);
  expect(result.status).toBe(401);
  expect(issued(result, "desk-ai-openrouter")).toBeUndefined();
  expect(await result.text()).not.toContain(key);
});

test("credentials are excluded from model content; a key echoed across delta boundaries is suppressed", async () => {
  const cookie = await login();
  const key = "private-echo-check-key";
  vi.stubEnv("DESK_SHARE_SERVER_AI", "1");
  vi.stubEnv("OPENROUTER_API_KEY", key);
  let completions = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/models")) return catalogue();
    completions++;
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer " + key);
    expect(init.body).not.toContain(key);
    return sse([
      { model: key, usage: { unrelatedData: key }, choices: [{ delta: { content: "Text " + key.slice(0, 8) } }] },
      { choices: [{ delta: { content: key.slice(8) }, finish_reason: "stop" }] },
    ].map((event) => "data: " + JSON.stringify(event) + "\n\n").join("") + "data: [DONE]\n\n");
  });
  const data = { model, paid: false, messages: input };
  expect((await call("chat", { ...data, messages: [{ role: "user", content: key }] }, cookie)).status).toBe(400);
  expect(completions).toBe(0);
  const result = await call("chat", data, cookie);
  const body = await result.text();
  expect(body).toContain("Odpověď byla zastavena");
  expect(body).not.toContain(key);
  expect(body).not.toContain(key.slice(0, 8));
  expect(completions).toBe(1);
});

test("known Groq catalog prices cannot authorize generation without proof of a free account", async () => {
  const cookie = await login();
  const calls = vi.fn(async (url: string) => {
    expect(url).toBe("https://api.groq.com/openai/v1/models");
    return catalogue();
  });
  vi.stubGlobal("fetch", calls);
  const result = await call("providerConnect", { provider: "Groq", key: "groq-test-key-unknown-tier" }, cookie);
  expect(await result.json()).toMatchObject({ models: 1, free: 0 });
  const seal = result.headers.get("set-cookie")!.split(";", 1)[0];
  expect((await call("chat", { provider: "Groq", model, paid: false, messages: input }, cookie + "; " + seal)).status).toBe(403);
  expect(calls).toHaveBeenCalledTimes(1);
});

test("provider circuit honors Retry-After by API credential and grows bounded backoff", () => {
  let now = Date.now();
  vi.spyOn(Date, "now").mockImplementation(() => now);
  vi.spyOn(Math, "random").mockReturnValue(0);
  const service = providers({ OpenRouter: { key: "unique-circuit-test-account" } }).find((p) => p.name === "OpenRouter")!;
  const independent = { ...service, key: "independent-circuit-test-account" };
  recordCircuit(service, model, new ResponseError("limit", 429, 120000));
  expect(() => checkCircuit(service, "different")).toThrow(expect.objectContaining({ retryAfter: 120000 }));
  expect(() => checkCircuit(independent, model)).not.toThrow();
  now += 120001;
  expect(() => checkCircuit(service, model)).not.toThrow();
  recordCircuit(service, model, new ResponseError("limit", 429, 1000));
  expect(() => checkCircuit(service, model)).toThrow(expect.objectContaining({ retryAfter: 60000 }));
  recordCircuit(independent, model, new ResponseError("unavailable", 503));
  expect(() => checkCircuit(independent, "different")).not.toThrow();
  recordCircuit(independent, model, new ResponseError("model quota", 429));
  expect(() => checkCircuit(independent, "different")).not.toThrow();
});

test("stateful failover retries only planned providers with identical content after 429 and broken SSE", async () => {
  const candidates = [
    { provider: "OpenRouter", id: model },
    { provider: "Groq", id: "mock-groq" },
    { provider: "Gemini", id: "mock-gemini" },
    { provider: "Ignored", id: "mock-extra" },
  ];
  const payloads: { provider: string; messages: typeof input }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const data = JSON.parse(String(init.body));
    payloads.push(data);
    if (data.provider === "OpenRouter")
      return Response.json({ error: "quota" }, { status: 429, headers: { "Retry-After": "87" } });
    if (data.provider === "Groq")
      return sse("data: " + JSON.stringify({ choices: [{ delta: { content: "Rozpracováno" } }] }) + "\n\n");
    return sse(done("Dokončeno"));
  });
  const failures: ResponseError[] = [];
  let rendered = "";
  for await (const event of routedEvents(candidates, new AbortController().signal, () => {
    rendered = "";
    return { messages: input, paid: false };
  }, (error) => failures.push(error as ResponseError))) {
    rendered += event.choices?.[0]?.delta?.content ?? "";
  }
  expect(payloads.map((p) => p.provider)).toEqual(["OpenRouter", "Groq", "Gemini"]);
  expect(payloads.every((p) => JSON.stringify(p.messages) === JSON.stringify(input))).toBe(true);
  expect(failures[0].retryAfter).toBe(87000);
  expect(failures[1].status).toBe(502);
  expect(rendered).toBe("Dokončeno");
});

test("no failover runs after a desk-wide limit or explicit cancellation", async () => {
  const fetcher = vi.fn(async () => Response.json({ error: "limit", code: "desk-limit" }, { status: 429 }));
  vi.stubGlobal("fetch", fetcher);
  const signal = new AbortController();
  const candidates = [{ provider: "OpenRouter", id: model }, { provider: "Gemini", id: "test" }];
  const run = () => routedEvents(candidates, signal.signal, () => ({ messages: input }), () => {}).next();
  await expect(run()).rejects.toMatchObject({ deskLimit: true });
  signal.abort();
  await expect(run()).rejects.toMatchObject({ name: "AbortError" });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test("Gemini can share a session with OpenRouter and rechecks the exact credential billing state before every chat", async () => {
  const cookie = await login();
  const key = "test-api-gemini-verification";
  const token = "google-access-only-for-verification";
  const resource = "projects/123/locations/global/keys/fictional";
  vi.stubEnv("GEMINI_VERIFICATION_TOKEN", token);
  const supported = "gemini-3.1-flash-lite";
  let billed = false;
  let sent = 0;
  let checks = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    if (url === "https://openrouter.ai/api/v1/key") return Response.json({ data: {} });
    if (url === "https://openrouter.ai/api/v1/models") return catalogue();
    if (url === "https://apikeys.googleapis.com/v2/" + resource + "/keyString") {
      expect(headers.get("authorization")).toBe("Bearer " + token);
      return Response.json({ keyString: key });
    }
    if (url === "https://cloudbilling.googleapis.com/v1/projects/123/billingInfo") {
      expect(headers.get("authorization")).toBe("Bearer " + token);
      checks++;
      return Response.json({ projectId: "test-project", billingEnabled: billed });
    }
    expect(url).not.toContain(key);
    if (url === "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000") {
      expect(headers.get("x-goog-api-key")).toBe(key);
      return Response.json({ models: [{
        name: "models/" + supported, inputTokenLimit: 1000000, outputTokenLimit: 8192,
        supportedGenerationMethods: ["generateContent"],
      }] });
    }
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
    expect(headers.get("authorization")).toBe("Bearer " + key);
    expect(String(init.body)).not.toContain(token);
    sent++;
    return sse(done("Bezplatný test"));
  });
  const first = await call("providerConnect", { provider: "OpenRouter", key: "another-mock-session-key" }, cookie);
  const second = await call("providerConnect", { provider: "Gemini", key, resource }, cookie);
  expect(await second.json()).toEqual({ models: 1, free: 1 });
  const own = [cookie, issued(first, "desk-ai-openrouter")!.split(";", 1)[0], issued(second, "desk-ai-gemini")!.split(";", 1)[0]].join("; ");
  const status = await (await call("status", {}, own)).json();
  expect(status.providers.filter((p: { source?: string }) => p.source === "session")).toHaveLength(2);
  const options = { provider: "Gemini", model: supported, paid: false, messages: input };
  const chat = await call("chat", options, own);
  let text = "";
  for await (const event of events(chat.body!)) text += event.choices?.[0]?.delta?.content ?? "";
  expect(text).toBe("Bezplatný test");
  billed = true;
  expect((await call("chat", options, own)).status).toBe(403);
  expect(checks).toBe(3);
  expect(sent).toBe(1);
});

test("provider diagnostics honor the same account cooldown as connection checks", async () => {
  const cookie = await login();
  vi.stubEnv("DESK_SHARE_SERVER_AI", "1");
  vi.stubEnv("OPENROUTER_API_KEY", "diagnostics-only-fake-account");
  const fetcher = vi.fn(async () => Response.json({ error: "quota" }, {
    status: 429, headers: { "Retry-After": "180" },
  }));
  vi.stubGlobal("fetch", fetcher);
  for (let i=0; i<3; i++) {
    const result = await call("providerTest", { provider:"OpenRouter" }, cookie);
    expect(result.status).toBe(429);
    expect(Number(result.headers.get("retry-after"))).toBeGreaterThan(170);
  }
  expect(fetcher).toHaveBeenCalledOnce();
});

test("rate limit explanations use fixed text and account reset without leaking upstream data", async () => {
  const {providerFailure,streamProviderFailure}=await import("./app/api/provider-failure");
  for(const [message,label] of [["requests per minute","Minutový"],["Temporarily rate limited upstream","provozovatele"],["overloaded","přetížená"],["daily limit","denní"],["quota","kvótu"],["unknown","nesdělila"]]){
    const error={message:message+" test-private-text",code:429};
    const response=Response.json({error},{status:429,headers:{"X-RateLimit-Reset":String(Date.now()+65000)}});
    const result=await providerFailure(response,"OpenRouter");
    expect(result.message).toContain(label);
    expect(result.message).not.toContain("test-private");
    expect(result.retryAfter).toBeGreaterThan(60000);
    expect(streamProviderFailure(response,error,"OpenRouter").message).toContain(label);
  }
});
