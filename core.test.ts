import { test, expect, vi, afterEach } from "vitest";
import { engine } from "./formula";
import { externalProposal, create, free, propose, safePath, sensitive, backup } from "./core";
import { NextRequest } from "next/server";
import { POST } from "./app/api/route";
import { chatHistory } from "./app/chat-history";

vi.mock("./app/api/provider-circuit", () => ({
  checkCircuit: () => {},
  recordCircuit: () => {},
}));

test("the conversation keeps the original request without replaying intermediate agent source", () => {
  const history = chatHistory([
    { role: "user", text: "Zachovej mobilní navigaci." },
    { role: "assistant", job: "draft", text: "@@FILE styles.css\n" + "a{}\n".repeat(4000) },
    { role: "assistant", job: "draft", text: "@@FILE index.html\n<h1>Test</h1>", target: "site" },
  ], [], 20, 6000);
  expect(history.map(({ content }) => content)).toEqual([
    "Zachovej mobilní navigaci.", "Projektová změna · návrh",
  ]);
});
test("formulas, dependencies and cycles", () => {
  const rows = [
    ["2", "4"],
    ["=SUM(A1:B1)", '=IF(A2>4,"ok","no")'],
    ["=AVERAGE(A1:B1)", "=COUNT(A1:B1)"],
    ["=MIN(A1:B1)", "=MAX(A1:B1)"],
    ["=A5", "=alert(1)"],
  ];
  const calc = engine(rows);
  expect(["A2", "B2", "A3", "B3", "A4", "B4", "A5", "B5"].map(calc)).toEqual([
    6,
    "ok",
    3,
    2,
    2,
    4,
    "#CHYBA",
    "#CHYBA",
  ]);
  rows[0][0] = "5";
  expect(engine(rows)("A2")).toBe(9);
});
test("conservative prices", () => {
  expect(free({ prompt: "0", completion: "0" })).toBe(true);
  for (const v of [
    { prompt: "0" },
    { prompt: 0, completion: 0, request: "0.03" },
    { prompt: "", completion: 0 },
  ])
    expect(free(v)).toBe(false);
});
test("revision and targeted operation", () => {
  const a = create("Dokumenty", "Můj");
  a.data.text = "kapitola A a B";
  const o = { id: a.id, rev: 0, type: "replace", before: "A", value: "C" };
  expect(propose(o, [a]).data.text).toBe("kapitola C a B");
  expect(a.data.text).toContain("A");
  for (const v of [
    { rev: 1 },
    { type: "exec" },
    { id: "other" },
    { before: "z" },
  ])
    expect(() => propose({ ...o, ...v }, [a])).toThrow();
});
test("files and backup", () => {
  for (const p of [".env", "../x", "x/.git/config", "key.pem", "__proto__"])
    expect(safePath(p)).toBe(false);
  expect(sensitive("github_pat_abc")).toBe(true);
  expect(backup.safeParse({ version: 2 }).success).toBe(false);
});
test("AI data and chart", () => {
  const a = propose(
    { type: "cells", id: "new", rev: 0, cells: { A1: "3", A2: "=A1+1" } },
    [],
  );
  expect(engine(a.data.sheets.List1)("A2")).toBe(4);
  expect(
    propose(
      {
        id: "new",
        rev: 0,
        type: "chart",
        graph: {
          source: a.id,
          sheet: "List1",
          range: "A1:B3",
          type: "line",
          legend: true,
          x: "",
          y: "",
          color: "#1144ee",
        },
      },
      [a],
    ).kind,
  ).toBe("Grafy");
});
const origin = "http://localhost:3000";
function call(data: object, cookie = "", site = origin) {
  const body = JSON.stringify(data);
  return POST(
    new NextRequest(origin + "/api", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: site,
        "content-length": String(body.length),
        "content-type": "application/json",
        cookie,
      },
      body,
    }),
  );
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function login() {
  vi.stubEnv("DESK_PASSWORD", "long-test-only-password");
  vi.stubEnv("DESK_ORIGIN", "");
  vi.stubEnv("GITHUB_DESK_TOKEN", "mockGithub");
  vi.stubEnv("OPENROUTER_API_KEY", "mockRouter");
  const r = await call({
    action: "login",
    password: "long-test-only-password",
  });
  return r.headers.get("set-cookie")!.split(";")[0];
}
test("authentication, origin, price check before upstream", async () => {
  const cookie = await login(),
    fetcher = vi.fn(async () =>
      Response.json({
        data: [{ id: "p", pricing: { prompt: "2", completion: "1" } }],
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  const b = {
    action: "chat",
    model: "p",
    paid: false,
    messages: [{ role: "user", content: "hi" }],
  };
  expect((await call(b)).status).toBe(401);
  expect((await call(b, cookie, "https://other.invalid")).status).toBe(403);
  expect((await call(b, cookie)).status).toBe(403);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
test("GitHub mock creates commit, new ref and PR only after approval", async () => {
  const cookie = await login(),
    sha = "a".repeat(40),
    baseTree = "b".repeat(40),
    nextTree = "c".repeat(40),
    nextCommit = "d".repeat(40),
    calls: string[] = [];
  let newBranch = "";
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push(String(init.method) + " " + url);
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    if (url.endsWith("/git/trees")) {
      expect(body.base_tree).toBe(baseTree);
      return Response.json({ sha: nextTree });
    }
    if (url.endsWith("/git/commits")) {
      expect(body.parents).toEqual([sha]);
      expect(body.tree).toBe(nextTree);
      return Response.json({ sha: nextCommit });
    }
    if (url.endsWith("/git/refs")) {
      expect(body.sha).toBe(nextCommit);
      expect(body.ref).toMatch(/^refs\/heads\/vibedesk\//);
      newBranch = body.ref.slice("refs/heads/".length);
      return Response.json({ ref: body.ref });
    }
    if (url.endsWith("/pulls")) {
      expect(body).toMatchObject({ head: newBranch, base: "main" });
      return Response.json({ html_url: "https://github.com/test/repo/pull/1" });
    }
    return Response.json({
      sha,
      private: true,
      commit: { tree: { sha: baseTree } },
    });
  });
  const b = {
    action: "publish",
    repo: "test/repo",
    branch: "main",
    title: "add",
    changes: { "index.html": "hi" },
    sha,
    pr: true,
    expectedPrivate: true,
  };
  expect((await call(b, cookie)).ok).toBe(false);
  expect(calls).toHaveLength(0);
  expect((await call({ ...b, approved: true }, cookie)).ok).toBe(true);
  expect(calls.map((s) => s.split("/").pop())).toEqual([
    "repo",
    "main",
    "trees",
    "commits",
    "refs",
    "pulls",
  ]);
  expect(calls.some((s) => s.startsWith("PATCH"))).toBe(false);
});
test("free chat sends zero caps and propagates rate limit", async () => {
  const cookie = await login();
  const mock = vi.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith("/models"))
      return Response.json({
        data: [
          { id: "openrouter/free", pricing: { prompt: "0", completion: "0" } },
        ],
      });
    const payload = JSON.parse(String(init.body));
    expect(payload.provider.max_price).toEqual({
      prompt: 0,
      completion: 0,
      request: 0,
    });
    expect(String(init.body)).not.toContain("mockRouter");
    return new Response(null, { status: 429 });
  });
  vi.stubGlobal("fetch", mock);
  const r = await call(
    {
      action: "chat",
      messages: [{ role: "user", content: "Zpráva" }],
      paid: false,
      model: "openrouter/free",
    },
    cookie,
  );
  expect(r.status).toBe(429);
  expect(mock).toHaveBeenCalledTimes(2);
});
test("GitHub mock loads repo, tree and text, rejects binary", async () => {
  const cookie = await login(),
    sha = "1".repeat(40);
  vi.stubGlobal("fetch", async (url: string) =>
    Response.json(
      url.includes("user/repos")
        ? [{ full_name: "a/b" }]
        : url.includes("/trees/")
          ? { tree: [{ path: "text.txt", sha }] }
          : {
              content: Buffer.from(url.endsWith(sha) ? "Ahoj" : "\0").toString(
                "base64",
              ),
            },
    ),
  );
  expect(await (await call({ action: "repos" }, cookie)).json()).toEqual([
    "a/b",
  ]);
  expect(
    (
      await (
        await call({ action: "tree", repo: "a/b", branch: "main" }, cookie)
      ).json()
    ).tree[0].sha,
  ).toBe(sha);
  expect(
    await (await call({ action: "blob", repo: "a/b", sha }, cookie)).json(),
  ).toEqual({ text: "Ahoj" });
  expect(
    (await call({ action: "blob", repo: "a/b", sha: "0".repeat(40) }, cookie))
      .ok,
  ).toBe(false);
});
test("only requested code file is updated", () => {
  const app = create("Aplikace", "Test");
  const v = propose(
    {
      type: "file",
      id: app.id,
      rev: 0,
      path: "script.js",
      value: "console.log(42)",
    },
    [app],
  );
  expect(v.data.files["index.html"]).toBe(app.data.files["index.html"]);
  expect(v.data.files["script.js"]).toContain("42");
  expect(app.data.files["script.js"]).toBe("");
});
import { events, readJson } from "./transport";
test("HTML gateways never reach JSON parsing", async () => {
  for (const status of [200, 502, 504])
    for (const type of ["text/html", "application/json"]) {
      await expect(
        readJson(
          new Response("<!doctype html><title>x</title>", {
            status,
            headers: { "Content-Type": type },
          }),
          "API",
        ),
      ).rejects.toThrow("HTML");
    }
});
test("SSE split bytes, multiline, keepalive and malformed tail", async () => {
  const bytes = new TextEncoder().encode(
    ': ping\r\n\r\ndata: {"text":\r\ndata: "ž"}\r\n\r\ndata: [DONE]',
  );
  const body = new ReadableStream({
    start(c) {
      for (const b of bytes) c.enqueue(Uint8Array.of(b));
      c.close();
    },
  });
  const values = [];
  for await (const v of events(body)) values.push(v.text);
  expect(values).toEqual(["ž"]);
  for (const tail of ["data: <html>", "data: {", "data: []\n\n", 'data: {"choices":false}\n\n', ""]) {
    const stream = events(
      new Response('data: {"text":"safe"}\n\n' + tail).body!,
    );
    expect((await stream.next()).value.text).toBe("safe");
    await expect(stream.next()).rejects.toThrow();
  }
});
test("a silent SSE connection releases its reader and keeps the accepted first frame", async () => {
  const cancelled = vi.fn();
  const body = new ReadableStream({
    start(output) {
      output.enqueue(new TextEncoder().encode('data: {"text":"První část"}\n\n'));
    },
    cancel: cancelled,
  });
  const stream = events(body, 25);
  expect((await stream.next()).value.text).toBe("První část");
  await expect(stream.next()).rejects.toMatchObject({ status: 504 });
  await vi.waitFor(() => expect(cancelled).toHaveBeenCalledOnce());
  expect(body.locked).toBe(false);
});
test("HTML instead of a catalog or GitHub data becomes a Czech JSON error", async () => {
  const cookie = await login();
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response("<!doctype html><title>portal</title>", {
        headers: { "Content-Type": "text/html" },
      }),
  );
  for (const action of ["models", "repos"]) {
    const r = await call({ action }, cookie);
    expect(r.status).toBe(502);
    expect(r.headers.get("content-type")).toContain("application/json");
    expect((await r.json()).error).toContain("HTML");
  }
});
import {
  parseProposal,
  outputOptions,
  completedPrefix,
  finishError,
} from "./generation";
test("batch assembly must be complete, unique and self-contained", () => {
  const head =
    '@@APP {"id":"new","rev":0}\n@@FILE index.html\n<script src="a.js"></script>\n@@END\n';
  const half = head + "@@FILE a.js\nfunc";
  expect(completedPrefix(half)).toBe(head);
  for (const text of [
    half,
    head + "@@DONE",
    head + "@@FILE index.html\nx\n@@END\n@@DONE",
    head + "@@FILE ../secret\nx\n@@END\n@@DONE",
  ])
    expect(() => parseProposal(text, [], [])).toThrow();
  const op = parseProposal(
    head + "@@FILE a.js\nalert(1)\n@@END\n@@DONE",
    [],
    [],
  );
  expect(propose(op, []).kind).toBe("Aplikace");
  expect(parseProposal("<html>test</html>", [], [])).toBeUndefined();
  expect(() =>
    propose(
      {
        type: "cells",
        id: "new",
        rev: 0,
        path: "__proto__",
        cells: { A1: "a" },
      },
      [],
    ),
  ).toThrow();
});
test("output bounded by model and context", () => {
  expect(
    outputOptions(
      {
        max: 32000,
        context_length: 60000,
        params: ["max_tokens", "reasoning"],
      },
      50,
    ),
  ).toEqual({ max_tokens: 16384, reasoning: { effort: "low", exclude: true } });
  expect(outputOptions({ max: 1024 }, 10).max_tokens).toBe(1024);
  expect(() => outputOptions({ context_length: 1000 }, 1000)).toThrow();
  expect(finishError("length")).toContain("tokenů");
});
test("GitHub branches, commits, permission failures and stale head (mock)", async () => {
  const cookie = await login(),
    repo = "a/b",
    branch = "main";
  for (const action of ["commits", "branches"]) {
    vi.stubGlobal("fetch", async (url: string) => {
      expect(url).toContain("/" + action + "?");
      return Response.json([{ name: branch }]);
    });
    expect((await call({ action, repo, branch }, cookie)).ok).toBe(true);
  }
  for (const status of [400, 401, 403, 404, 429, 500]) {
    vi.stubGlobal("fetch", async () => new Response("<html>", { status }));
    expect((await call({ action: "repos" }, cookie)).status).toBe(status);
  }
  vi.stubGlobal("fetch", async () =>
    Response.json({ sha: "a".repeat(40), private: true }),
  );
  expect(
    (
      await call(
        {
          action: "publish",
          repo,
          branch,
          title: "test",
          changes: { "a.js": "x" },
          sha: "b".repeat(40),
          pr: false,
          expectedPrivate: true,
          approved: true,
        },
        cookie,
      )
    ).status,
  ).toBe(409);
});
import { githubCommand, githubFiles } from "./core";
test("direct saves, combined task and negative intent", () => {
  expect(githubCommand("Ulož to na GitHub do Eva/Web.")).toEqual({
    repo: "Eva/Web",
    generate: false,
  });
  expect(
    githubCommand(
      "Vytvoř aplikaci a ulož ji na https://github.com/Eva/web.git",
    ),
  ).toEqual({ repo: "Eva/web", generate: true });
  expect(githubCommand("Neukládej to na GitHub")).toBeUndefined();
  expect(githubCommand("Jak uložit na GitHub?")).toBeUndefined();
  expect(Object.keys(githubFiles(create("Dokumenty", "Můj text")))).toEqual([
    "Můj-text.md",
  ]);
});
test("temporary GitHub PAT is tied to one authenticated session and disconnects", async () => {
  const one = await login(),
    two = await login();
  vi.stubEnv("GITHUB_DESK_TOKEN", "");
  const token = "github_pat_" + "a".repeat(40);
  const connect = { action: "connectGithub", token };
  const mock = vi.fn(async (url: string) =>
    Response.json(
      url.endsWith("/user")
        ? { login: "demo" }
        : url.endsWith("demo/web")
          ? { default_branch: "main", private: true }
          : { sha: "a".repeat(40) },
    ),
  );
  vi.stubGlobal("fetch", mock);
  expect((await call(connect)).status).toBe(401);
  expect(mock).not.toHaveBeenCalled();
  expect((await call(connect, one)).ok).toBe(true);
  expect((await (await call({ action: "status" }, two)).json()).git).toBe(
    false,
  );
  expect(
    await (await call({ action: "destination", repo: "demo/web" }, one)).json(),
  ).toEqual({ sha: "a".repeat(40), branch: "main", private: true });
  expect((await call({ action: "disconnectGithub" }, one)).ok).toBe(true);
  expect((await call({ action: "repos" }, one)).status).toBe(401);
});
import { providers, catalog } from "./providers";
import { fresh } from "./core";
import { snapshot, restore, rank } from "./studio";
test("Provider adapters block unknown costs, custom URL from a request and disabled models", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 61000);
  const cookie = await login();
  vi.stubEnv("GROQ_API_KEY", "fake");
  vi.stubEnv("CUSTOM_API_KEY", "fake");
  vi.stubEnv("CUSTOM_BASE_URL", "http://test.invalid/");
  const fetcher = vi.fn(async () =>
    Response.json({
      data: [{ id: "sample", pricing: { prompt: "0", completion: "0" } }],
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  expect(
    (
      await call(
        {
          action: "chat",
          provider: "Groq",
          model: "sample",
          messages: [{ role: "user", content: "test" }],
          paid: false,
        },
        cookie,
      )
    ).status,
  ).toBe(403);
  expect(fetcher).not.toHaveBeenCalled();
  await expect(
    catalog(providers().find((x) => x.name === "Custom")!),
  ).rejects.toThrow("HTTPS");
  expect(
    (await call({ action: "models", provider: "https://evil.invalid" }, cookie))
      .status,
  ).toBe(400);
});
test("router and deduplicated points", () => {
  const p = fresh(),
    a = create("Dokumenty", "A");
  p.items = [a];
  const id = snapshot(p, "1");
  snapshot(p, "2");
  expect(p.pool.length).toBe(1);
  a.data.text = "x";
  restore(p, id);
  expect(p.items[0].data.text).toBe("");
  expect(p.points.length).toBe(3);
  const m = {
    name: "fast",
    id: "a",
    pricing: {},
    context_length: 5000,
    free: true,
  };
  expect(
    rank([m, { ...m, id: "b", free: false }], p, "", 10, "a"),
  ).toHaveLength(0);
});
import { deployment, research } from "./services";
import { project } from "./core";
test("fixed research host and static-only Vercel with approval (mock)", async () => {
  vi.stubEnv("RESEARCH_ENABLED", "1");
  vi.stubEnv("VERCEL_TOKEN", "simulated");
  const fetcher = vi.fn(async (url: URL, opts: RequestInit) => {
    expect(opts.redirect).toBe("error");
    if (url.hostname === "cs.wikipedia.org")
      return Response.json({
        query: {
          search: [{ title: "Praha", snippet: "<b>Praha</b>", pageid: 23 }],
        },
      });
    expect(url.hostname).toBe("api.vercel.com");
    if (url.pathname === "/v9/projects/demo")
      return Response.json({ id: "demo", name: "demo" });
    expect(url.pathname).toBe("/v13/deployments");
    expect(JSON.parse(String(opts.body)).target).toBeUndefined();
    return Response.json({
      id: "dpl_mock",
      url: "demo.vercel.app",
      readyState: "QUEUED",
    });
  });
  vi.stubGlobal("fetch", fetcher);
  const req = {
    op: "start",
    id: "demo",
    files: { "index.html": "<p>Text</p>" },
  };
  await expect(deployment(req)).rejects.toThrow();
  await expect(
    deployment({ ...req, approved: true, files: { "api/demo.js": "bad" } }),
  ).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
  expect(await deployment({ ...req, approved: true })).toMatchObject({
    readyState: "QUEUED",
  });
  expect(await research({ query: "Praha" })).toEqual([
    { title: "Praha", pageid: 23, snippet: "Praha" },
  ]);
});
test("upgrade 1.1 project, review point and reject broken history", () => {
  const legacy = JSON.parse(JSON.stringify(fresh()));
  delete legacy.studio;
  delete legacy.pool;
  delete legacy.points;
  const p = project.parse(legacy);
  expect(p.studio.mode).toBe("EDIT");
  p.items = [create("Aplikace", "app")];
  snapshot(p, "start");
  const copy = project.parse(JSON.parse(JSON.stringify(p)));
  expect(copy.points.length).toBe(1);
  expect(project.safeParse({ ...copy, pool: [] }).success).toBe(false);
});
test("backups restore the same raster bytes and keep text proposals separate", () => {
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9E8AAAAASUVORK5CYII=";
  const p = fresh();
  const app = create("Aplikace", "Galerie");
  app.data.assets = { "media/logo.png": png };
  p.items = [app];
  snapshot(p, "Před úpravou");
  const copy = project.parse(JSON.parse(JSON.stringify(p)));
  expect(copy.items[0].data.assets).toEqual({ "media/logo.png": png });
  expect(() => propose({
    type: "file", id: app.id, rev: app.rev, path: "MEDIA/logo.png", value: "text",
  }, [app])).toThrow();
  app.data.assets["media/logo.png"] = btoa("This is not a PNG image.");
  expect(project.safeParse(p).success).toBe(false);
});
test("Groq catalog is available but an unknown price blocks generation even after opt-in", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 130000);
  const cookie = await login();
  vi.stubEnv("GROQ_API_KEY", "fake");
  vi.stubEnv("DESK_ALLOW_PAID", "1");
  const fetcher = vi.fn(async (url: string) => {
    expect(url).toBe("https://api.groq.com/openai/v1/models");
    return Response.json({ data: [{ id: "sample" }] });
  });
  vi.stubGlobal("fetch", fetcher);
  expect(
    await (await call({ action: "models", provider: "Groq" }, cookie)).json(),
  ).toMatchObject([{ id: "sample", free: false }]);
  const r = await call(
    {
      action: "chat",
      provider: "Groq",
      model: "sample",
      paid: true,
      messages: [{ role: "user", content: "test" }],
    },
    cookie,
  );
  expect(r.status).toBe(403);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
test("FREE ONLY rejects known paid models with the legacy flag and opt-in set", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 130000);
  vi.stubEnv("DESK_ALLOW_PAID", "1");
  vi.stubEnv("OPENROUTER_API_KEY", "fake");
  const cookie = await login();
  const fetcher = vi.fn(async (url: string) => {
    expect(url).toBe("https://openrouter.ai/api/v1/models");
    return Response.json({
      data: [{ id: "sample", pricing: { prompt: "0.001", completion: "0.002" } }],
    });
  });
  vi.stubGlobal("fetch", fetcher);
  const response = await call({
    action: "chat",
    model: "sample",
    paid: true,
    messages: [{ role: "user", content: "Fiktivní zadání" }],
  }, cookie);
  expect(response.status).toBe(403);
  expect(fetcher).not.toHaveBeenCalled();
});
test("request size is checked against bytes, including requests without Content-Length", async () => {
  const request = (body: string, length?: string) =>
    new NextRequest(origin + "/api", {
      method: "POST",
      headers: {
        origin,
        host: new URL(origin).host,
        "content-type": "application/json",
        ...(length ? { "content-length": length } : {}),
      },
      body,
    });
  expect(
    (await POST(request(JSON.stringify({ action: "status" })))).status,
  ).toBe(200);
  expect(
    (
      await POST(
        request(
          JSON.stringify({ action: "status", padding: "č".repeat(400001) }),
          "1",
        ),
      )
    ).status,
  ).toBe(413);
});
test("an invalid job or recovery attachment cannot strand the next chat", () => {
  const p = fresh();
  p.chats[0].messages.push({
    role: "assistant",
    text: "x",
    recovery: { context: ["<!doctype html>"], reason: "cut", prompt: "X" },
  });
  expect(project.safeParse(p).success).toBe(false);
  p.chats[0].messages[0].recovery!.context = [
    JSON.stringify({ id: "a", rev: 0, text: "keep" }),
  ];
  expect(project.safeParse(p).success).toBe(true);
  p.items = [create("Dokumenty", "A")];
  p.items.push(p.items[0]);
  expect(project.safeParse(p).success).toBe(false);
});
test("OpenRouter tests the key privately and only accepts inline images for vision", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 200000);
  const cookie = await login();
  let seen = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/key")) {
      expect(new Headers(init.headers).get("Authorization")).toBe(
        "Bearer mockRouter",
      );
      return Response.json({ data: { label: "DO NOT RELAY" } });
    }
    if (url.endsWith("/models"))
      return Response.json({
        data: ["text", "vision"].map((id) => ({
          id,
          pricing: { prompt: 0, completion: 0 },
          architecture: {
            input_modalities: id === "text" ? ["text"] : ["text", "image"],
          },
        })),
      });
    const body = JSON.parse(String(init.body));
    expect(body.messages.at(-1).content[1].image_url.url).toMatch(
      /^data:image\/jpeg;base64,/,
    );
    seen++;
    return new Response("data: [DONE]\n\n", {
      headers: { "Content-Type": "text/event-stream" },
    });
  });
  const r = await call(
    { action: "providerTest", provider: "OpenRouter" },
    cookie,
  );
  expect(await r.json()).toEqual({ models: 2, free: 2 });
  const req = {
    action: "chat",
    model: "vision",
    paid: false,
    messages: [{ role: "user", content: "popis" }],
    image: "data:image/jpeg;base64,/9j/AAAA",
  };
  expect(
    (await call({ ...req, image: "https://example.org/image.jpg" }, cookie)).ok,
  ).toBe(false);
  expect((await call({ ...req, model: "text" }, cookie)).ok).toBe(false);
  expect((await call(req, cookie)).ok).toBe(true);
  expect(seen).toBe(1);
});

test("a document operation anchors repeated text only when the UI selected the position", () => {
  const doc = create("Dokumenty", "Dvě kapitoly");
  doc.data.text = "Ahoj\nAhoj";
  const operation = {
    type: "replace",
    id: doc.id,
    rev: doc.rev,
    before: "Ahoj",
    value: "Dobrý den",
  };
  const selection = JSON.stringify({
    id: doc.id,
    rev: doc.rev,
    position: 5,
    text: "Ahoj",
  });
  expect(() => parseProposal(JSON.stringify(operation), [doc], [])).toThrow();
  const proposal = parseProposal(JSON.stringify(operation), [doc], [selection]);
  expect(propose(proposal, [doc]).data.text).toBe("Ahoj\nDobrý den");
  expect(() =>
    parseProposal(
      JSON.stringify({ ...operation, position: 0 }),
      [doc],
      [selection],
    ),
  ).toThrow();
  doc.rev++;
  expect(() => propose(proposal, [doc])).toThrow(/Konflikt/);
});

test("commercial provider catalogs authenticate on their fixed host without assuming a free tariff", async () => {
  const cases = [
    ["Groq", "GROQ_API_KEY", "https://api.groq.com/openai/v1/models"],
    ["Cerebras", "CEREBRAS_API_KEY", "https://api.cerebras.ai/v1/models"],
    ["NVIDIA", "NVIDIA_API_KEY", "https://integrate.api.nvidia.com/v1/models"],
    ["OpenAI", "OPENAI_API_KEY", "https://api.openai.com/v1/models"],
    ["Custom", "CUSTOM_API_KEY", "https://8.8.8.8/v1/models"],
  ];
  vi.stubEnv("CUSTOM_BASE_URL", "https://8.8.8.8/v1");
  for (const [service, env, endpoint] of cases) {
    vi.stubEnv(env, "test-only-key");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      expect(url).toBe(endpoint);
      expect(init.redirect).toBe("error");
      expect(new Headers(init.headers).get("authorization")).toBe(
        "Bearer test-only-key",
      );
      return Response.json({
        data: [{ id: "sample", pricing: { prompt: 0, completion: 0 } }],
      });
    });
    const adapter = providers().find((p) => p.name === service)!;
    expect(await catalog(adapter)).toMatchObject([
      { id: "sample", free: false, provider: service },
    ]);
  }
});

test("Gemini verifies the exact key's project and rejects billed, unknown, and unlisted models before generation", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 180000);
  const cookie = await login();
  const key = "test-gemini-key";
  const resource = "projects/123/locations/global/keys/sample";
  vi.stubEnv("GEMINI_API_KEY", key);
  vi.stubEnv("GEMINI_KEY_RESOURCE", resource);
  vi.stubEnv("GEMINI_VERIFICATION_TOKEN", "test-verification-token");
  let actualKey = "another-key";
  let billingEnabled = true;
  let billingAccountName = "billingAccounts/sample";
  let verificationStatus = 200;
  let completions = 0;
  const listed = "gemini-3.8-flash";
  const unlisted = "gemini-paid-model";
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect(init.redirect).toBe("error");
    expect(url).not.toContain(key);
    const requestHeaders = new Headers(init.headers);
    if (url === "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000") {
      expect(requestHeaders.get("x-goog-api-key")).toBe(key);
      expect(requestHeaders.has("authorization")).toBe(false);
      return Response.json({ models: [listed, unlisted].map((id) => ({
        name: "models/" + id,
        inputTokenLimit: 1048576,
        outputTokenLimit: 65536,
        supportedGenerationMethods: ["generateContent"],
      })) });
    }
    if (url === "https://apikeys.googleapis.com/v2/" + resource + "/keyString") {
      expect(requestHeaders.get("authorization")).toBe("Bearer test-verification-token");
      return Response.json({ keyString: actualKey }, { status: verificationStatus });
    }
    if (url === "https://cloudbilling.googleapis.com/v1/projects/123/billingInfo") {
      expect(requestHeaders.get("authorization")).toBe("Bearer test-verification-token");
      return Response.json({ projectId: "sample", billingEnabled, billingAccountName });
    }
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
    expect(requestHeaders.get("authorization")).toBe("Bearer " + key);
    expect(JSON.parse(String(init.body))).toMatchObject({ model: listed, max_tokens: 1200 });
    completions++;
    return new Response("data: [DONE]\n\n", { headers: { "Content-Type": "text/event-stream" } });
  });
  const chat = (model: string) => call({ action: "chat", provider: "Gemini", model,
    paid: false, outputLimit: 1200, messages: [{ role: "user", content: "Pouze fiktivní zadání" }],
  }, cookie);
  expect((await chat(listed)).status).toBe(403);
  actualKey = key;
  expect((await chat(listed)).status).toBe(403);
  billingEnabled = false;
  expect((await chat(listed)).status).toBe(403);
  billingAccountName = "";
  expect((await chat(unlisted)).status).toBe(403);
  verificationStatus = 401;
  expect((await chat(listed)).status).toBe(403);
  expect(completions).toBe(0);
  verificationStatus = 200;
  const passed = await chat(listed);
  expect(passed.status).toBe(200);
  await passed.text();
  expect(completions).toBe(1);
  billingEnabled = true;
  expect((await chat(listed)).status).toBe(403);
  expect(completions).toBe(1);
});

test("metered search needs server opt-in and returns inert public references", async () => {
  vi.stubEnv("RESEARCH_ENABLED", "1");
  vi.stubEnv("BRAVE_SEARCH_API_KEY", "test-only-key");
  const fetcher = vi.fn(async (url: URL, opts: RequestInit) => {
    expect(url.origin).toBe("https://api.search.brave.com");
    expect(url.searchParams.get("q")).toBe("Praha");
    expect(opts.redirect).toBe("error");
    return Response.json({
      web: {
        results: [
          {
            title: "<b>Praha</b>",
            url: "https://example.org/a",
            description: "<strong>Město</strong>",
          },
        ],
      },
    });
  });
  vi.stubGlobal("fetch", fetcher);
  await expect(research({ provider: "brave", query: "Praha" })).rejects.toThrow(
    "Brave",
  );
  expect(fetcher).not.toHaveBeenCalled();
  vi.stubEnv("RESEARCH_ALLOW_METERED_SEARCH", "1");
  expect(await research({ provider: "brave", query: "Praha" })).toEqual([
    { title: "Praha", url: "https://example.org/a", snippet: "Město" },
  ]);
});

test("AI deletion requires the current whole file and never removes the last file", () => {
  const app = create("Aplikace", "Test");
  app.data.files = {
    "index.html": "<p>Tady</p>",
    "obsolete.js": "const obsolete=1",
  };
  const op = {
    type: "deleteFile",
    id: app.id,
    rev: app.rev,
    path: "obsolete.js",
  };
  const ref = {
    id: app.id,
    rev: app.rev,
    path: op.path,
    text: app.data.files[op.path],
  };
  expect(() => parseProposal(JSON.stringify(op), [app], [])).toThrow();
  expect(() =>
    parseProposal(
      JSON.stringify(op),
      [app],
      [JSON.stringify({ ...ref, text: "obsolete" })],
    ),
  ).toThrow();
  const proposal = parseProposal(
    JSON.stringify(op),
    [app],
    [JSON.stringify(ref)],
  );
  expect(propose(proposal, [app]).data.files).toEqual({
    "index.html": "<p>Tady</p>",
  });
  expect(app.data.files["obsolete.js"]).toBeDefined();
  app.rev++;
  expect(() => propose(proposal, [app])).toThrow(/Konflikt/);
  delete app.data.files["index.html"];
  expect(() => propose({ ...op, rev: app.rev }, [app])).toThrow(/Poslední/);
});

test("publish avoids writes if the reviewed private visibility changes", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 220000);
  const cookie = await login();
  const inspected = vi.fn(async () => Response.json({ private: false }));
  vi.stubGlobal("fetch", inspected);
  const response = await call(
    {
      action: "publish",
      repo: "demo/vibedesk",
      branch: "main",
      title: "Změna",
      changes: { "index.html": "<h1>Ahoj</h1>" },
      sha: "a".repeat(40),
      pr: false,
      approved: true,
      expectedPrivate: true,
    },
    cookie,
  );
  expect(response.status).toBe(409);
  expect(inspected).toHaveBeenCalledTimes(1);
});

test("configured secret values are rejected even without a recognizable prefix", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 230000);
  const cookie = await login();
  const secret = "testValueForCredentialOnly";
  vi.stubEnv("GROQ_API_KEY", secret);
  const fetcher = vi.fn(async () =>
    Response.json({
      data: [{ id: "sample", pricing: { prompt: 0, completion: 0 } }],
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  expect(
    (
      await call(
        {
          action: "chat",
          model: "sample",
          paid: false,
          messages: [{ role: "user", content: "tady " + secret }],
        },
        cookie,
      )
    ).status,
  ).toBe(400);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test("Retry-After handles seconds and dates and oversized SSE frames are rejected", async () => {
  const { events, retryDelay } = await import("./transport");
  expect(retryDelay("30")).toBe(30000);
  expect(retryDelay("Thu, 01 Jan 1970 00:01:00 GMT", 10000)).toBe(50000);
  expect(retryDelay("invalid")).toBe(0);
  await expect(async () => {
    for await (const packet of events(
      new Response("data: " + "x".repeat(2000001)).body!,
    ))
      void packet;
  }).rejects.toThrow("Příliš velká událost SSE");
});

test("OpenRouter wrapped degradation is reported as unavailable without leaking upstream detail", async () => {
  const { providerFailure } = await import("./app/api/provider-failure");
  const response = Response.json(
    {
      error: {
        message: "Provider returned error",
        metadata: {
          raw: JSON.stringify({
            detail: "DEGRADED function cannot be invoked",
            trace: "internal-provider-trace",
          }),
        },
      },
    },
    { status: 400 },
  );
  const failure = await providerFailure(response, "OpenRouter");
  expect(failure.status).toBe(503);
  expect(failure.message).toContain("dočasně nedostupný");
  expect(failure.message).not.toContain("internal-provider-trace");
});

test("an upstream degradation inside SSE keeps the delivered content and hides provider details", async () => {
  const { relay } = await import("./app/api/relay");
  const controller = new AbortController();
  const upstream = new Response(
    'data: {"choices":[{"delta":{"content":"První soubor"}}]}\n\n' +
      'data: {"error":{"code":400,"metadata":{"raw":"DEGRADED function cannot be invoked. internal-provider-trace"}}}\n\n',
    { headers: { "Content-Type": "text/event-stream" } },
  );
  const response = relay(
    Promise.resolve(upstream),
    controller,
    controller.signal,
  );
  const body = await response.text();
  expect(response.status).toBe(200);
  expect(body).toContain("První soubor");
  expect(body).toContain('"status":503');
  expect(body).toContain("dočasně nedostupný");
  expect(body).not.toContain("internal-provider-trace");
  expect(body).not.toContain("[DONE]");
});

test.each([
  { detail: { message: "DEGRADED function cannot be invoked" } },
  { state: "DEGRADED", detail: "function cannot be invoked" },
])(
  "OpenRouter recognizes a structured upstream degradation in an HTTP failure (%j)",
  async (raw) => {
    const { providerFailure } = await import("./app/api/provider-failure");
    const response = Response.json(
      {
        error: { metadata: { raw } },
      },
      { status: 400 },
    );
    expect((await providerFailure(response, "OpenRouter")).status).toBe(503);
  },
);

test.each([
  {
    headers: { "Retry-After": "45" },
    metadata: { headers: { "retry-after": "5" } },
    seconds: "45",
  },
  {
    headers: {},
    metadata: {
      headers: { "Retry-After": "35", authorization: "private-upstream-value" },
    },
    seconds: "35",
  },
  { headers: {}, metadata: { retry_after: 25 }, seconds: "25" },
])(
  "SSE rate limit keeps the requested cooldown ($seconds s)",
  async ({ headers, metadata, seconds }) => {
    const { relay } = await import("./app/api/relay");
    const controller = new AbortController();
    const upstream = new Response(
      'data: {"choices":[{"delta":{"content":"První soubor"}}]}\n\n' +
        "data: " +
        JSON.stringify({
          error: { code: 429, message: "private-upstream-value", metadata },
        }) +
        "\n\n",
      {
        headers: {
          "Content-Type": "text/event-stream",
          ...(headers["Retry-After"]
            ? { "Retry-After": headers["Retry-After"] }
            : {}),
        },
      },
    );
    const response = relay(
      Promise.resolve(upstream),
      controller,
      controller.signal,
    );
    const body = await response.text();
    expect(response.status).toBe(200);
    expect(body).toContain("První soubor");
    expect(body).toContain('"status":429');
    expect(body).toContain('"retryAfter":"' + seconds + '"');
    expect(body).not.toContain("private-upstream-value");
    expect(body).not.toContain("[DONE]");
  },
);

test("a revoked temporary GitHub token clears the connection, and a valid token reconnects", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 260000);
  const cookie = await login();
  vi.stubEnv("GITHUB_DESK_TOKEN", "");
  let denied = false;
  vi.stubGlobal("fetch", async (url: string) =>
    denied
      ? new Response(null, { status: 401 })
      : Response.json(
          url.endsWith("/user")
            ? { login: "demo" }
            : [{ full_name: "demo/soukromy" }],
        ),
  );
  const connect = (suffix: string) =>
    call(
      { action: "connectGithub", token: "github_pat_" + suffix.repeat(32) },
      cookie,
    );
  expect((await connect("x")).status).toBe(200);
  expect(
    (await (await call({ action: "status" }, cookie)).json()).temporary,
  ).toBe(true);
  denied = true;
  expect((await call({ action: "repos" }, cookie)).status).toBe(401);
  expect((await (await call({ action: "status" }, cookie)).json()).git).toBe(
    false,
  );
  denied = false;
  expect((await connect("y")).status).toBe(200);
  expect(await (await call({ action: "repos" }, cookie)).json()).toEqual([
    "demo/soukromy",
  ]);
  await call({ action: "disconnectGithub" }, cookie);
});

test("publish rejects credentials in a commit title before contacting GitHub", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 270000);
  const cookie = await login();
  const secret = "credentialsUsedOnlyByThisTest";
  vi.stubEnv("GROQ_API_KEY", secret);
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect(
    (
      await call(
        {
          action: "publish",
          repo: "demo/soukromy",
          branch: "main",
          title: "Change " + secret,
          sha: "a".repeat(40),
          changes: { "index.html": "Ahoj" },
          expectedPrivate: true,
          pr: false,
          approved: true,
        },
        cookie,
      )
    ).status,
  ).toBe(400);
  expect(fetcher).not.toHaveBeenCalled();
});

test("large chat history keeps the newest eligible messages within the context budget", async () => {
  const { chatHistory } = await import("./app/chat-history");
  const file = create("Aplikace", "Testovací aplikace");
  const history: Parameters<typeof chatHistory>[0] = Array.from(
    { length: 4000 },
    () => ({
      role: "user",
      text: "Starší práce",
    }),
  );
  history.push(
    { role: "user", text: "D".repeat(9000) },
    {
      role: "assistant",
      text: "Zdroj o velké délce".repeat(1000),
      target: file.id,
    },
    { role: "assistant", text: "Stav zápisu", info: "GitHub" },
    {
      role: "assistant",
      text: "Rozpracovaný kód",
      recovery: { prompt: "Zkus", reason: "Výpadek", context: [] },
    },
    { role: "user", text: "Přidej tabulku" },
  );
  const prefix = "[konec zprávy]\n";
  const result = chatHistory(history, [file], 3, 2000);
  expect(result).toHaveLength(3);
  expect(result[0].content).toMatch(/^\[konec zprávy\]\nD+$/);
  expect(result[0].content.startsWith(prefix)).toBe(true);
  expect(result[1].content).toBe("Projektová změna · Testovací aplikace");
  expect(result[2].content).toBe("Přidej tabulku");
  expect(result.reduce((sum, item) => sum + item.content.length, 0)).toBe(2000);
  expect(history).toHaveLength(4005);
  expect(history.at(-4)?.text).toHaveLength(
    "Zdroj o velké délce".length * 1000,
  );
});

test("exact Czech replacement is local, revision checked, and preserves every other byte", async () => {
  const { exactCommand, localReplacement } = await import("./app/exact-edit");
  const item = create("Aplikace", "Rozpočet");
  const first = "<label>Partka (Kč) <input></label>\n";
  const rest = "<aside>Partka (Kč)</aside>\n";
  item.data.files["index.html"] = first + rest;
  const target = {
    id: item.id,
    path: "index.html",
    rev: item.rev,
    text: first,
    position: 0,
  };
  const command = exactCommand("Změň text „Partka (Kč)“ na „Částka (Kč)“.");
  expect(command).toEqual({ before: "Partka (Kč)", value: "Částka (Kč)" });
  const result = propose(
    localReplacement(
      [item],
      [JSON.stringify(target)],
      command!.before,
      command!.value,
    ),
    [item],
  );
  expect(result.data.files).toEqual({
    ...item.data.files,
    "index.html": first.replace("Partka", "Částka") + rest,
  });
  expect(item.data.files["index.html"]).toBe(first + rest);
  expect(() =>
    localReplacement(
      [item],
      [JSON.stringify({ ...target, rev: item.rev + 1 })],
      command!.before,
      command!.value,
    ),
  ).toThrow(/Cíl/);
  expect(() =>
    localReplacement(
      [item],
      [JSON.stringify({ ...target, text: first + rest })],
      command!.before,
      command!.value,
    ),
  ).toThrow(/právě jednou/);
});

test("strict edits accept well-formed fenced JSON and safe narrowing, never a swapped target", () => {
  const a = create("Aplikace", "Test");
  a.data.files["index.html"] =
    "<label>Partka (Kč)</label>\n<small>Partka (Kč)</small>";
  const context = JSON.stringify({
    id: a.id,
    rev: a.rev,
    path: "index.html",
    text: "<label>Partka (Kč)</label>",
    position: 0,
  });
  const op = {
    id: a.id,
    rev: a.rev,
    type: "replace",
    path: "index.html",
    before: "Partka",
    value: "Částka",
  };
  const result = parseProposal(
    "```json\n" + JSON.stringify(op) + "\n```",
    [a],
    [context],
    true,
  );
  expect(propose(result, [a]).data.files["index.html"]).toBe(
    "<label>Částka (Kč)</label>\n<small>Partka (Kč)</small>",
  );
  expect(() =>
    parseProposal(
      JSON.stringify({ ...op, path: "script.js" }),
      [a],
      [context],
      true,
    ),
  ).toThrow(/soubor/);
  expect(() =>
    parseProposal(
      JSON.stringify({ ...op, rev: a.rev + 1 }),
      [a],
      [context],
      true,
    ),
  ).toThrow(/revize/);
  expect(() =>
    parseProposal(JSON.stringify({ ...op, position: 4 }), [a], [context], true),
  ).toThrow(/pozici/);
});

test("a multi-file patch is atomic and refuses changes to a file outside the context", () => {
  const a = create("Aplikace", "Test");
  a.data.files = { "index.html": "<b>A</b>", "style.css": "b{color:navy}" };
  const refs = Object.entries(a.data.files).map(([path, text]) =>
    JSON.stringify({ path, text, id: a.id, rev: a.rev }),
  );
  const op = {
    id: a.id,
    rev: a.rev,
    type: "replaceBatch",
    edits: [
      { path: "index.html", before: "<b>A</b>", value: "<b>B</b>" },
      { path: "style.css", before: "navy", value: "green" },
    ],
  };
  const planned = parseProposal(JSON.stringify(op), [a], refs);
  expect(propose(planned, [a]).data.files).toEqual({
    "index.html": "<b>B</b>",
    "style.css": "b{color:green}",
  });
  expect(() =>
    parseProposal(JSON.stringify(op), [a], refs.slice(0, 1)),
  ).toThrow(/soubor/);
  expect(() =>
    propose({ ...op, edits: [op.edits[0], { ...op.edits[0], before: "A" }] }, [
      a,
    ]),
  ).toThrow(/Překrývající/);
  expect(a.data.files["index.html"]).toBe("<b>A</b>");
});

test("preview storage rejects oversized bytes and keys and cannot address another workspace", async () => {
  const { previewEntries, previewScope } = await import("./app/preview-data");
  expect(
    previewEntries([
      ["total", "42"],
      ["odd", "<částka>"],
    ]),
  ).toEqual([
    ["total", "42"],
    ["odd", "<částka>"],
  ]);
  expect(
    previewEntries([
      ["total", "1"],
      ["total", "2"],
    ]),
  ).toBeUndefined();
  expect(previewEntries([["amount", "🧪".repeat(18000)]])).toBeUndefined();
  expect(previewEntries([["x".repeat(129), "1"]])).toBeUndefined();
  expect(previewScope("a:1", "b")).not.toBe(previewScope("a", "1:b"));
});

test("project batches sort dependencies and reject missing, cyclic and out-of-scope files", async () => {
  const { readProjectPlan, stageFiles, releaseProposal } = await import("./project-plan");
  const manifest = {
    name: "Project Studio", summary: "Seznam projektů",
    files: [
      { path: "index.html", purpose: "Vstup", needs: ["src/view.js"] },
      { path: "src/view.js", purpose: "Zobrazení", needs: ["src/state.js"] },
      { path: "src/state.js", purpose: "Stav", needs: [] },
    ],
  };
  const mk = (files: Record<string, string>) => JSON.stringify({ type: "files", id: "new", rev: 0, files });
  const plan = readProjectPlan(JSON.stringify(manifest), 2);
  expect(plan.batches).toEqual([["src/state.js", "src/view.js"], ["index.html"]]);
  expect(() => stageFiles(mk({ "src/state.js": "const x=1;" }), plan, 0)).toThrow(/přesně/);
  const files = { "src/state.js": "const x=1;", "src/view.js": "console.log(x);" };
  plan.filesReady = stageFiles(mk(files), plan, 0);
  expect(() => stageFiles(mk({ "index.html": '<script src="lost.js"></script>' }), plan, 1)).toThrow(/lost.js/);
  plan.filesReady = stageFiles(mk({ "index.html": '<script src="src/state.js"></script><script src="src/view.js"></script>' }), plan, 1);
  expect(propose(releaseProposal(plan), []).data.files).toMatchObject(files);
  expect(() => readProjectPlan(JSON.stringify(manifest), 1)).toThrow(/limit/);
  manifest.files[2].needs.push("index.html");
  expect(() => readProjectPlan(JSON.stringify(manifest), 2)).toThrow(/cyklus/);
  manifest.files[2].needs = ["missing.js"];
  expect(() => readProjectPlan(JSON.stringify(manifest), 2)).toThrow(/závislost/);
});

test("project routing rejects tiny and opaque aliases and learns from measured reasoning-only failures", async () => {
  const { rank, studio } = await import("./studio");
  const { outputOptions } = await import("./generation");
  const model = (id: string, max: number) => ({
    id, name: id, max, free: true, context_length: 262144,
    pricing: { prompt: 0, completion: 0 }, params: ["max_tokens", "reasoning", "structured_outputs"],
  });
  const small = model("liquid/lfm-3-1.7b:free", 8192);
  const fast = model("catalog/fast-27b:free", 65536);
  const slow = model("catalog/slow-32b:free", 65536);
  const p = { studio: studio.parse({ route: "Auto", usage: [{
    time: 1, provider: "OpenRouter", model: slow.id, mode: "AGENT", stage: "files",
    ms: 24677, ok: false, finish: "length", output: 8192, reasoning: 8192,
  }] }) } as Parameters<typeof rank>[1];
  expect(rank([small, model("openrouter/free", 200000), slow, fast], p, "Vytvoř aplikaci", 100, "", { stage: "files" }))
    .toEqual([fast, slow]);
  expect(outputOptions(fast, 300, true)).toMatchObject({ reasoning: { enabled: false } });
});

test("a 36-file project restores its saved prefix and validates the remaining scope", async () => {
  const { readProjectPlan, stageFiles, releaseProposal } = await import("./project-plan");
  const { enqueue } = await import("./studio");
  const { fresh, backup } = await import("./core");
  const project = fresh();
  const task = enqueue(project, "Vytvoř komplexní webovou aplikaci.");
  const files = Array.from({ length: 35 }, (_, i) => ({
    path: "src/mod-" + i + ".js",
    purpose: "Modul " + i,
    needs: i ? ["src/mod-" + (i - 1) + ".js"] : [],
  }));
  files.push({ path: "index.html", purpose: "Vstup", needs: ["src/mod-34.js"] });
  const plan = readProjectPlan(JSON.stringify({ name: "Velký projekt", summary: "Test", files }), 20);
  task.plan = plan;
  task.steps = plan.batches.map((paths) => paths.join(", "));
  const save = (plan: NonNullable<typeof task.plan>, step: number) =>
    stageFiles(JSON.stringify({
      type: "files", id: "new", rev: 0,
      files: Object.fromEntries(plan.batches[step].map((path) => [
        path, path === "index.html" ? '<script src="src/mod-34.js"></script>' : "console.log(42);",
      ])),
    }), plan, step);
  for (; task.step < 9; task.step++) plan.filesReady = save(plan, task.step);
  const state = {
    version: 1, projects: [project], current: project.id, dark: false, size: 14,
    model: "", favorites: [], window: 12, requests: 10, guide: true,
  };
  expect(backup.safeParse({ ...state, projects: [{ ...project, studio: {
    ...project.studio, tasks: [{ ...task, step: 0 }],
  }}] }).success).toBe(false);
  const restored = backup.parse(JSON.parse(JSON.stringify(state))).projects[0].studio.tasks[0];
  expect(Object.keys(restored.plan!.filesReady)).toHaveLength(18);
  for (let index = restored.step; index < restored.steps.length; index++)
    restored.plan!.filesReady = save(restored.plan!, index);
  expect(Object.keys(propose(releaseProposal(restored.plan!), []).data.files)).toHaveLength(36);
});

test("agent edit steps request JSON when the free model advertises response format", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 200000);
  const cookie = await login();
  let requests = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/models"))
      return Response.json({ data: [{
        id: "free-json",
        pricing: { prompt: 0, completion: 0 },
        supported_parameters: ["max_tokens", "response_format"],
      }] });
    const body = JSON.parse(String(init.body));
    requests++;
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.provider.max_price).toEqual({ prompt: 0, completion: 0, request: 0 });
    expect(body.max_tokens).toBe(900);
    return new Response("data: [DONE]\n\n", { headers: { "Content-Type": "text/event-stream" } });
  });
  const result = await call({ action: "chat", model: "free-json", stage: "edit-files", mode: "AGENT",
    paid: false, outputLimit: 900, messages: [{ role: "user", content: "Fiktivní změna" }],
  }, cookie);
  expect(result.ok).toBe(true);
  await result.text();
  expect(requests).toBe(1);
});

test("OpenRouter daily free quota keeps only the valid reset and a safe message in HTTP and SSE", async () => {
  const now = 1800000000000;
  vi.spyOn(Date, "now").mockReturnValue(now);
  const { providerFailure, streamProviderFailure } =
    await import("./app/api/provider-failure");
  const incoming = {
    code: 429,
    message:
      "Rate limit exceeded: free-models-per-day. Private upstream detail.",
    metadata: { headers: { "X-RateLimit-Reset": String(now + 3_600_000) } },
  };
  const makeResponse = () =>
    Response.json({ error: incoming }, { status: 429 });
  const result = await providerFailure(makeResponse(), "OpenRouter");
  expect(result.message).toContain("Denní kvóta bezplatných modelů");
  expect(result.message).not.toContain("Private upstream detail");
  expect(result.retryAfter).toBe(3_600_000);
  expect(
    streamProviderFailure(makeResponse(), incoming, "OpenRouter"),
  ).toMatchObject({
    status: 429,
    retryAfter: "3600",
  });
  const other = await providerFailure(makeResponse(), "Groq");
  expect(other.message).not.toContain("Denní kvóta");
  expect(other.retryAfter).toBe(0);
  const invalid = {
    ...incoming,
    metadata: { headers: { "X-RateLimit-Reset": String(now + 200_000_000) } },
  };
  expect(
    streamProviderFailure(makeResponse(), invalid, "OpenRouter").retryAfter,
  ).toBeUndefined();
});

test("LM Studio qualifies only explicitly configured local models and never follows catalog redirects", async () => {
  const { providers, catalog } = await import("./providers");
  vi.stubEnv("LMSTUDIO_ENABLED", "1");
  vi.stubEnv("LMSTUDIO_LOCAL_MODELS", "local-installed,private-cloud");
  vi.stubEnv("LMSTUDIO_API_KEY", "");
  const service = providers().find((entry) => entry.name === "LMStudio")!;
  expect(service).toMatchObject({ local: true, enabled: true, base: "http://127.0.0.1:1234/v1/" });
  const fetchModels = vi.fn(async () => Response.json({
    data: [{ id: "local-installed" }, { id: "not-approved" }, { id: "private-cloud" }],
  }));
  vi.stubGlobal("fetch", fetchModels);
  expect(await catalog(service)).toMatchObject([{ id: "local-installed", provider: "LMStudio", free: true }]);
  expect(fetchModels).toHaveBeenCalledWith(
    "http://127.0.0.1:1234/v1/models",
    expect.objectContaining({ redirect: "error", headers: {} }),
  );
});

test("external work accepts only exact edits to a selected file and revision", () => {
  const app = create("Aplikace", "Test");
  const op = {type:"replace",id:app.id,rev:0,path:"index.html",before:"Ahoj",value:"Dobrý den"};
  const read = (updates: object, paths = ["index.html"]) =>
    externalProposal(JSON.stringify({...op,...updates}),[app],app.id,paths);
  expect(read({})).toEqual(op);
  expect(() => read({},["script.js"])).toThrow();
  for(const change of [{id:"new"},{rev:1},{before:"!"},{position:0},{type:"deleteFile"},{value:"password="+"a".repeat(12)}])
    expect(() => read(change)).toThrow();
  expect(app.data.files["index.html"]).toContain("Ahoj");
});
