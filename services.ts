import { z } from "zod";
import { readJson, ResponseError } from "./transport";
import { safePath, sensitive } from "./core";
const opts = { redirect: "error" as const, cache: "no-store" as const };
export async function research(raw: unknown) {
  const { query, page, provider } = z
    .object({
      query: z.string().trim().min(1).max(180),
      page: z.number().int().positive().optional(),
      provider: z.enum(["wikipedia", "brave"]).default("wikipedia"),
    })
    .parse(raw);
  if (process.env.RESEARCH_ENABLED !== "1" || sensitive(query))
    throw new ResponseError(
      "Zapni RESEARCH_ENABLED=1 na serveru a zkontroluj dotaz.",
      403,
    );
  if (provider === "brave") {
    const key = process.env.BRAVE_SEARCH_API_KEY;
    if (!key || process.env.RESEARCH_ALLOW_METERED_SEARCH !== "1")
      throw new ResponseError(
        "Webové vyhledávání vyžaduje klíč Brave a povolení účtovaných požadavků na serveru.",
        403,
      );
    const url = new URL("https://api.search.brave.com/res/v1/web/search");
    url.search = new URLSearchParams({
      q: query,
      count: "5",
      safesearch: "moderate",
    }).toString();
    const result = await readJson(
      await fetch(url, {
        ...opts,
        headers: { "X-Subscription-Token": key, Accept: "application/json" },
        signal: AbortSignal.timeout(15000),
      }),
      "Brave Search",
    );
    return z
      .array(
        z.object({
          title: z.string(),
          url: z.url({ protocol: /^https?$/ }),
          description: z.string().optional(),
        }),
      )
      .parse(result.web?.results ?? [])
      .slice(0, 5)
      .map((source) => ({
        title: source.title.replace(/<[^>]*>/g, "").slice(0, 250),
        url: source.url,
        snippet: (source.description || "")
          .replace(/<[^>]*>/g, "")
          .slice(0, 1600),
      }));
  }
  const url = new URL("https://cs.wikipedia.org/w/api.php");
  url.search = new URLSearchParams(
    page
      ? {
          action: "query",
          prop: "extracts",
          explaintext: "1",
          exintro: "1",
          pageids: String(page),
          format: "json",
        }
      : {
          action: "query",
          list: "search",
          srsearch: query,
          format: "json",
          srlimit: "5",
        },
  ).toString();
  const res = await readJson(
    await fetch(url, {
      ...opts,
      headers: {
        "User-Agent":
          "VibeDesk/1.3 (personal research; https://github.com/Krystof570)",
      },
      signal: AbortSignal.timeout(15000),
    }),
    "Wikipedie",
  );
  if (page)
    return {
      extract: z.string().parse(res.query.pages[page].extract).slice(0, 6000),
    };
  return z
    .array(
      z.object({
        pageid: z.number().int().positive(),
        title: z.string(),
        snippet: z.string(),
      }),
    )
    .parse(res.query.search)
    .map((r) => ({ ...r, snippet: r.snippet.replace(/<[^>]*>/g, "") }));
}
export async function deployment(raw: unknown) {
  const key = process.env.VERCEL_TOKEN;
  if (!key)
    throw new ResponseError(
      "Nastav VERCEL_TOKEN na serveru a restartuj jej.",
      403,
    );
  const b = z
    .object({
      op: z.enum(["projects", "start", "status", "logs"]),
      id: z
        .string()
        .regex(/^[\w-]+$/)
        .optional(),
      approved: z.boolean().optional(),
      files: z
        .record(
          z
            .string()
            .refine(
              (n) =>
                safePath(n) &&
                /\.(html|css|js|txt|svg)$/i.test(n) &&
                !/^api\//i.test(n),
            ),
          z.string(),
        )
        .optional(),
    })
    .parse(raw);
  async function call(path: string, body?: object) {
    const url = new URL("https://api.vercel.com/" + path);
    if (process.env.VERCEL_TEAM_ID)
      url.searchParams.set("teamId", process.env.VERCEL_TEAM_ID);
    const r = await fetch(url, {
      ...opts,
      method: body ? "POST" : "GET",
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return readJson(r, "Vercel");
  }
  if (b.op === "projects")
    return z
      .array(z.object({ id: z.string(), name: z.string() }))
      .parse((await call("v10/projects")).projects);
  if (!b.id) throw Error();
  if (b.op === "logs") {
    const logs = await call("v3/deployments/" + b.id + "/events?limit=80");
    return z
      .array(
        z.object({ text: z.string().optional(), type: z.string().optional() }),
      )
      .parse(logs)
      .map((x) =>
        sensitive(x.text || "")
          ? "[skryto]"
          : (x.text || x.type || "").slice(0, 500),
      )
      .join("\n");
  }
  let data;
  if (b.op === "start") {
    if (
      !b.approved ||
      !b.files?.["index.html"] ||
      sensitive(JSON.stringify(b.files)) ||
      Object.values(b.files).some((x) => sensitive(x))
    )
      throw new ResponseError(
        "Vyžaduje potvrzení, index.html a bezpečný statický obsah.",
        400,
      );
    const project = await call("v9/projects/" + b.id);
    if (
      project.id !== b.id ||
      project.framework ||
      project.buildCommand ||
      project.installCommand
    )
      throw new ResponseError(
        "Použij statický projekt bez sestavovacích příkazů.",
        400,
      );
    data = await call("v13/deployments", {
      name: project.name,
      project: b.id,
      files: Object.entries(b.files).map(([file, data]) => ({ file, data })),
      projectSettings: {
        framework: null,
        buildCommand: "",
        installCommand: "",
      },
    });
  } else data = await call("v13/deployments/" + b.id);
  return z
    .object({
      id: z.string(),
      url: z.string().regex(/^[\w.-]+\.vercel\.app$/),
      readyState: z.string().optional(),
    })
    .parse(data);
}
