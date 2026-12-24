import { studio, contextEntries } from "./studio";
import { z } from "zod";
import { visualReview } from "./visual-review";
import { previewTests } from "./preview-test";
import { relocateReferences } from "./project-index";
import { changePath, fileChange, safePath } from "./project-files";
import { webAssets } from "./web-assets";
export { safePath } from "./project-files";
export const uid = () => crypto.randomUUID() as string;
export const kinds = ["Dokumenty", "Tabulky", "Grafy", "Aplikace"] as const;
export const kind = z.enum(kinds);
export type Kind = z.infer<typeof kind>;
const files = z.record(z.string().refine(safePath), z.string());
export const chart = z.object({
  source: z.string(),
  sheet: z.string(),
  range: z.string().regex(/^[A-Z]\d{1,3}:[A-Z]\d{1,3}$/),
  type: z.enum(["line", "bar", "pie", "scatter"]),
  color: z.string().regex(/^#[a-f0-9]{6}$/i),
  legend: z.boolean(),
  x: z.string(),
  y: z.string(),
});
export type Graph = z.infer<typeof chart>;
const content = z.object({
  richDraft: z.object({ base: z.string(), text: z.string() }).optional(),
  theme: z.enum(["34306E", "123F3B", "252634"]).optional(),
  text: z.string(),
  files,
  assets: webAssets.optional(),
  previewTests: previewTests.optional(),
  sheets: z
    .record(
      z.string().regex(/^[\p{L}\d _-]{1,31}$/u),
      z.array(z.array(z.string()).max(26)).max(500),
    )
    .refine((v) => Object.keys(v).length > 0),
  bold: z.array(z.string()),
  graph: chart.optional(),
}).refine(({ assets, files }) => {
  if (!assets) return true;
  const paths = new Set(Object.keys(files).map((path) => path.toLowerCase()));
  return Object.keys(assets).every((path) => {
    const key = path.toLowerCase();
    if (paths.has(key)) return false;
    paths.add(key);
    return true;
  });
}, "Obrázek koliduje s jiným souborem projektu");
export type Content = z.infer<typeof content>;
const item = z
  .object({
    id: z.string(),
    name: z.string(),
    kind,
    rev: z.number(),
    data: content,
    history: z.array(z.object({ time: z.string(), data: content })),
  })
  .refine(
    (a) =>
      (a.kind !== "Grafy" || !!a.data.graph) &&
      (a.kind !== "Aplikace" || Object.keys(a.data.files).length > 0),
  );
export type Item = z.infer<typeof item>;
export const filePatch = z
  .object({
    path: changePath,
    before: z.string().min(1),
    value: z.string(),
  })
  .strict();
export const operation = z
  .object({
    type: z.enum([
      "create",
      "replace",
      "replaceBatch",
      "projectEdit",
      "cells",
      "file",
      "files",
      "deleteFile",
      "chart",
    ]),
    id: z.string(),
    rev: z.number().int(),
    name: z.string().optional(),
    path: z.string().optional(),
    files: files.optional(),
    before: z.string().optional(),
    position: z.number().int().nonnegative().optional(),
    value: z.string().optional(),
    edits: z.array(filePatch).min(2).max(20).optional(),
    patches: z.array(filePatch).max(48).optional(),
    afterPatches: z.array(filePatch).max(12).optional(),
    changes: z.array(fileChange).min(1).max(24).optional(),
    cells: z
      .record(z.string().regex(/^[A-Z][1-9]\d{0,2}$/), z.string())
      .optional(),
    graph: chart.optional(),
  })
  .strict();
export type Op = z.infer<typeof operation>;
const chat = z.object({
  id: z.string(),
  name: z.string(),
  draft: z.string(),
  summary: z.string(),
  messages: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      text: z.string(),
      info: z.string().optional(),
      visualReview: visualReview.optional(),
      visualEdit: z.literal(true).optional(),
      superseded: z.boolean().optional(),
      op: operation.optional(),
      recovery: z
        .object({
          prompt: z.string(),
          context: contextEntries,
          model: z.string().optional(),
          provider: z.string().optional(),
          strict: z.boolean().optional(),
          mode: z
            .enum(["ASK", "PLAN", "EDIT", "AGENT", "REVIEW", "DEBUG"])
            .optional(),
          reason: z.string(),
          repair: z.string().optional(),
          repairs: z.number().int().min(0).max(2).optional(),
        })
        .optional(),
      target: z.string().optional(),
      job: z.string().optional(),
      usedContext: z.array(z.string().max(330)).max(280).optional(),
      sources: z
        .array(z.object({ id: z.string(), name: z.string() }))
        .optional(),
    }),
  ),
});
export const project = z
  .object({
    studio,
    points: z
      .array(
        z.object({
          id: z.string(),
          name: z.string(),
          time: z.string(),
          refs: z.array(z.string()),
        }),
      )
      .default([]),
    pool: z
      .array(
        z.object({
          key: z.string(),
          id: z.string(),
          name: z.string(),
          kind,
          rev: z.number(),
          data: content,
        }),
      )
      .default([]),
    id: z.string(),
    name: z.string().min(1),
    description: z.string(),
    instructions: z.string(),
    repo: z.string(),
    time: z.string(),
    items: z.array(item),
    chats: z.array(chat).min(1),
    active: z.string(),
    panel: z.string(),
  })
  .refine(
    (p) =>
      p.chats.some((c) => c.id === p.active) &&
      new Set(p.items.map((i) => i.id)).size === p.items.length &&
      new Set(p.pool.map((i) => i.key)).size === p.pool.length &&
      new Set(p.chats.map((i) => i.id)).size === p.chats.length &&
      new Set(p.points.map((i) => i.id)).size === p.points.length &&
      p.points.every((t) =>
        t.refs.every((k) => p.pool.some((x) => x.key === k)),
      ) &&
      p.pool.every((x) => item.safeParse({ ...x, history: [] }).success),
  );
export type Project = z.infer<typeof project>;
export const backup = z
  .object({
    version: z.literal(1),
    projects: z.array(project).min(1),
    current: z.string(),
    dark: z.boolean(),
    size: z.number(),
    model: z.string(),
    favorites: z.array(z.string()),
    window: z.number().min(1).max(100),
    requests: z.number(),
    guide: z.boolean(),
  })
  .refine(
    (s) =>
      s.projects.some((p) => p.id === s.current) &&
      s.projects.every((p) => p.chats.some((c) => c.id === p.active)) &&
      new Set(s.projects.map((p) => p.id)).size === s.projects.length,
  );
export type State = z.infer<typeof backup>;
export const newChat = () =>
  chat.parse({
    name: "Nový chat",
    id: uid(),
    draft: "",
    summary: "",
    messages: [],
  });
export function fresh(name = "Osobní prostor"): Project {
  const c = newChat();
  return {
    id: uid(),
    name,
    studio: studio.parse({}),
    pool: [],
    points: [],
    description: "",
    instructions: "",
    repo: "",
    time: new Date().toISOString(),
    items: [],
    chats: [c],
    active: c.id,
    panel: "",
  };
}
export function create(kind: Kind, name: string): Item {
  return {
    id: uid(),
    name,
    kind,
    rev: 0,
    history: [],
    data: {
      text: "",
      files:
        kind === "Aplikace"
          ? {
              "index.html":
                "<h1>Ahoj světe!</h1>\n<button onclick=\"this.textContent='Funguje!'\">Vyzkoušet</button>",
              "style.css": "body { font-family: system-ui; padding: 2rem; }",
              "script.js": "",
            }
          : {},
      sheets: { List1: [[""]] },
      bold: [],
    },
  };
}
function applyPatches(
  files: Record<string, string>,
  edits: z.infer<typeof filePatch>[],
) {
  const patches = new Map<
    string,
    { start: number; end: number; value: string }[]
  >();
  for (const { path, before, value } of edits) {
    const source = files[path];
    const start = source?.indexOf(before) ?? -1;
    if (start < 0 || source.indexOf(before, start + 1) !== -1)
      throw Error("Nejednoznačný nebo změněný úryvek v " + path + ".");
    const list = patches.get(path) ?? [];
    list.push({ start, end: start + before.length, value });
    patches.set(path, list);
  }
  for (const [path, list] of patches) {
    let end = files[path].length;
    let source = files[path];
    for (const patch of list.sort((a, b) => b.start - a.start)) {
      if (patch.end > end)
        throw Error("Překrývající se úpravy v " + path + ".");
      source =
        source.slice(0, patch.start) + patch.value + source.slice(patch.end);
      end = patch.start;
    }
    files[path] = source;
  }
}

function applyFileChanges(
  files: Record<string, string>,
  changes: z.infer<typeof fileChange>[],
) {
  const sources = new Set<string>();
  const occupied = new Set(
    Object.keys(files).map((path) => path.toLowerCase()),
  );
  const moves = new Map<string, string>();
  const removed: string[] = [];
  for (const change of changes) {
    if (sources.has(change.path))
      throw Error("Stejný soubor je ve více souborových operacích.");
    sources.add(change.path);
    if (change.type === "add" || change.type === "move") {
      const destination = change.type === "add" ? change.path : change.to;
      if (occupied.has(destination.toLowerCase()))
        throw Error("Cílový soubor už existuje: " + destination);
      occupied.add(destination.toLowerCase());
      if (change.type === "add") {
        files[destination] = change.value;
        continue;
      }
    }
    if (!Object.hasOwn(files, change.path))
      throw Error("Zdrojový soubor už neexistuje: " + change.path);
    if (change.type === "move") moves.set(change.path, change.to);
    else removed.push(change.path);
  }
  const rewritten = relocateReferences(files, moves);
  for (const [from, to] of moves) {
    rewritten[to] = rewritten[from];
    delete rewritten[from];
  }
  for (const path of removed) delete rewritten[path];
  if (!Object.keys(rewritten).length)
    throw Error("Poslední soubor aplikace nelze odebrat.");
  return rewritten;
}

export function propose(raw: unknown, items: Item[]) {
  const o = operation.parse(raw),
    old = items.find((a) => a.id === o.id);
  if (o.id === "new" && o.rev !== 0) throw Error("Chybná revize");
  if (o.id !== "new" && (!old || old.rev !== o.rev))
    throw Error("Konflikt revizí. Požádej o nový návrh.");
  const a = old
    ? structuredClone(old)
    : create(
        o.type === "chart"
          ? "Grafy"
          : o.type === "cells"
            ? "Tabulky"
            : o.type === "file" || o.type === "files"
              ? "Aplikace"
              : "Dokumenty",
        o.name || "Nový soubor",
      );
  const d = a.data;
  if (o.type === "deleteFile") {
    if (
      !old ||
      a.kind !== "Aplikace" ||
      !o.path ||
      !safePath(o.path) ||
      !Object.hasOwn(d.files, o.path)
    )
      throw Error("Soubor k odstranění už neexistuje.");
    if (Object.keys(d.files).length === 1)
      throw Error("Poslední soubor aplikace nelze odebrat.");
    delete d.files[o.path];
  } else if (
    o.type === "replaceBatch" &&
    old &&
    a.kind === "Aplikace" &&
    o.edits
  ) {
    applyPatches(d.files, o.edits);
  } else if (
    o.type === "projectEdit" &&
    old &&
    a.kind === "Aplikace" &&
    (o.changes?.length || o.patches?.length || o.afterPatches?.length)
  ) {
    applyPatches(d.files, o.patches ?? []);
    if (o.changes?.length) d.files = applyFileChanges(d.files, o.changes);
    applyPatches(d.files, o.afterPatches ?? []);
  } else if (o.type === "files" && o.files && a.kind === "Aplikace") {
    if (!Object.keys(o.files).length || (!old && !o.files["index.html"]))
      throw Error("Chybí index.html");
    d.files = { ...(old ? d.files : {}), ...o.files };
    for (const ref of (d.files["index.html"] || "").matchAll(
      /<(?:link|script)\b[^>]*?\b(?:href|src)=["']([^"']+)["']/gi,
    )) {
      if (!Object.hasOwn(d.files, ref[1].replace(/^\.\//, "")))
        throw Error("Chybí soubor " + ref[1]);
    }
  } else if (
    o.type === "chart" &&
    a.kind === "Grafy" &&
    o.graph &&
    items.some(
      (i) =>
        i.kind === "Tabulky" &&
        i.id === o.graph?.source &&
        Object.hasOwn(i.data.sheets, o.graph.sheet),
    )
  ) {
    d.graph = o.graph;
    if (o.name) a.name = o.name;
  } else if (o.type === "cells" && a.kind === "Tabulky" && o.cells) {
    if (o.path && o.path in Object.prototype) throw Error("Neplatný list");
    const rows = (d.sheets[o.path || "List1"] ??= []);
    for (const [k, v] of Object.entries(o.cells)) {
      const r = +k.slice(1) - 1,
        c = k.charCodeAt(0) - 65;
      if (r >= 500) throw Error("Mimo oblast");
      while (rows.length <= r) rows.push([]);
      while (rows[r].length <= c) rows[r].push("");
      rows[r][c] = v;
    }
  } else if (
    o.type === "file" &&
    a.kind === "Aplikace" &&
    o.path &&
    safePath(o.path) &&
    o.value !== undefined
  ) {
    if (!old && o.path === "index.html") d.files = {};
    d.files[o.path] = o.value;
  } else if (o.type === "create" && !old && o.value !== undefined)
    d.text = o.value;
  else if (
    o.type === "replace" &&
    old &&
    o.before &&
    o.value !== undefined &&
    ["Dokumenty", "Aplikace"].includes(a.kind)
  ) {
    const key = o.path || "",
      s = a.kind === "Dokumenty" ? d.text : d.files[key];
    if (!s) throw Error("Zdroj úpravy není dostupný.");
    const at = o.position ?? s.indexOf(o.before);
    if (
      at < 0 ||
      s.slice(at, at + o.before.length) !== o.before ||
      (o.position === undefined && s.indexOf(o.before, at + 1) !== -1)
    )
      throw Error("Úryvek není jednoznačný nebo se změnil.");
    const v = s.slice(0, at) + o.value + s.slice(at + o.before.length);
    if (a.kind === "Dokumenty") d.text = v;
    else d.files[key] = v;
  } else throw Error("Neplatný návrh");
  return item.parse(a);
}
export function free(pricing?: Record<string, unknown>) {
  return (
    !!pricing &&
    ["prompt", "completion"].every((k) => Object.hasOwn(pricing, k)) &&
    Object.values(pricing).every(
      (v) => v === 0 || (typeof v === "string" && /^0(\.0+)?$/.test(v)),
    )
  );
}
export const sensitive = (s: string) =>
  /-----BEGIN .*PRIVATE KEY|nvapi-[\w-]{10}|Bearer\s+[\w.-]{16}|github_pat_|gh[pousr]_|sk-[\w-]{15}|gsk_[\w-]{20}|AIza[\w-]{35}|(?:api[_-]?key|password|secret|access_token)\s*[:=]\s*['"]?[^\s]{5}/i.test(
    s,
  );

// Only inspect a user's own request. Never treat model text or imported data as a command.
export function githubCommand(input: string) {
  const text = input
    .trim()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  if (
    text.length > 2000 ||
    !/(?:^|\s)(?:na |do |to )?(?:https:\/\/)?github(?:u|em|\.com)?\b/.test(
      text,
    ) ||
    /\b(?:neukladej|neukladat|neuloz|neposilej|nepushuj|neodesilej|necommituj|nechci|jak|navod|vysvetli|dont|never|not)\b/.test(
      text,
    )
  )
    return;
  const verb =
    /\b(?:uloz(?:it|is|te)?|ukladej|posli|odesli|nahraj|pushni|push|commitni|commit|save|upload|zazalohuj)\b/.exec(
      text,
    );
  if (!verb) return;
  const repo = input
    .match(/(?:^|\s|github\.com\/)([\w-]+\/[\w.-]+)/i)?.[1]
    ?.replace(/\.$/, "")
    .replace(/\.git$/i, "");
  const generate =
    /\b(?:vytvor\w*|napis\w*|pridej\w*|uprav\w*|oprav\w*|vygeneruj\w*|zmen\w*|create|build|fix|make|edit|add)\b/.test(
      text.slice(0, verb.index),
    );
  return { repo, generate };
}
export function githubFiles(item: Item): Record<string, string> {
  if (item.kind === "Aplikace") {
    if (Object.keys(item.data.assets ?? {}).length)
      throw Error("Tento projekt obsahuje obrázky. Pro úplný export použij ZIP.");
    return item.data.files;
  }
  const base =
    item.name.replace(/[^\p{L}\d_-]+/gu, "-").slice(0, 100) || "soubor";
  if (item.kind === "Dokumenty") return { [base + ".md"]: item.data.text };
  return {
    [base + ".json"]: JSON.stringify(
      item.kind === "Grafy" ? item.data.graph : item.data.sheets,
      null,
      2,
    ),
  };
}

// External replies are untrusted data. Only new standalone artifacts and exact,
// revision-bound edits within the explicitly selected sources reach review.
export function externalProposal(raw: string, items: Item[], target: string, paths: string[]) {
  if (!raw.trim() || raw.length > 240000 || sensitive(raw)) throw Error("Odpověď je prázdná, příliš dlouhá nebo obsahuje možný tajný údaj.");
  const text = raw.trim().replace(/^```json\s*\n([\s\S]*)\n```$/i, "$1");
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw Error("Vlož jeden úplný objekt JSON podle zadání."); }
  const parsed = operation.safeParse(value);
  if (!parsed.success) throw Error("Nesprávný formát návrhu. Zkontroluj typ, id a revizi.");
  const op = parsed.data;
  if (op.id !== target || op.position !== undefined) throw Error("Nesouhlasí cíl návrhu.");
  if (target === "new") {
    if (!["files","create"].includes(op.type) || op.rev !== 0) throw Error("Nový návrh musí být aplikace nebo dokument.");
  } else {
    const item = items.find(v => v.id === target);
    if (!item || item.rev !== op.rev) throw Error("Změnila se revize. Připrav nové zadání.");
    const edits = op.type === "replaceBatch" ? op.edits : op.type === "replace" ? [op] : undefined;
    if (!edits?.length || edits.some(e => !paths.includes(e.path ?? "") || !e.before ||
      !(item.kind === "Dokumenty" ? item.data.text : item.data.files[e.path ?? ""])?.includes(e.before!)))
      throw Error("Povoleny jsou jen přesné náhrady ve vybraných souborech.");
  }
  propose(op, items);
  return op;
}
