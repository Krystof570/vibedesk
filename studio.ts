import { benchmarkResult } from "./benchmark-result";
import { executionSettings, intelligence, type Intelligence } from "./agent-settings";
import { largeProject, projectPlan } from "./project-plan";
import { editSession } from "./project-edit";
import { requirement } from "./project-context";
import { z } from "zod";
import { outputRoom } from "./context-window";
import type { Project, Item } from "./core";
export const modes = [
  "ASK",
  "PLAN",
  "EDIT",
  "AGENT",
  "REVIEW",
  "DEBUG",
] as const;
export const routes = [
  "Local",
  "Manual",
  "Auto",
  "Fast",
  "Balanced",
  "Deep Thinking",
  "Coding",
  "Documents",
  "Data Analysis",
  "Vision",
] as const;
export const rules: Record<(typeof modes)[number], string> = {
  ASK: "Odpověz bez jakýchkoli změn.",
  PLAN: "Napiš jen číslovaný plán nejvýše pěti samostatně proveditelných kroků. Jeden krok na řádek, bez úvodu a bez kódu.",
  EDIT: "",
  AGENT:
    "Vykonej výhradně zadaný krok. Pro změnu použij jedinou operaci nebo dávku souborů.",
  REVIEW: "Proveď kontrolu a uveď nálezy s odkazy na zdroje, nic neměň.",
  DEBUG:
    "Zjisti příčinu a navrhni jednu přesnou opravu operací replace nebo file.",
};
const role = z.enum(modes);
const assistant = z.object({
  name: z.string(),
  icon: z.string(),
  description: z.string(),
  instructions: z.string(),
  mode: role,
  model: z.string(),
  provider: z.string(),
  files: z.array(z.string()),
});
const presets = [
  "Senior Developer",
  "Code Reviewer",
  "Debugger",
  "Document Editor",
  "Data Analyst",
  "Research Assistant",
  "Project Manager",
  "UI/UX Designer",
];
export function defaults() {
  return presets.map((name, i) => ({
    name,
    icon: ["⌘", "✓", "⚙", "¶", "Σ", "◎", "◫", "◇"][i],
    description: name,
    instructions:
      "Pracuj v roli " + name + ". Uveď předpoklady a ověřitelné výsledky.",
    mode: modes[[2, 4, 5, 2, 2, 0, 1, 2][i]],
    model: "",
    provider: "",
    files: [] as string[],
  }));
}
// Stored separately from chat prose because the revision is a write guard.
const attachment = z.object({
  id: z.string().min(1),
  rev: z.number().int().nonnegative(),
  text: z.string(),
  path: z.string().optional(),
  position: z.number().int().nonnegative().optional(),
  name: z.string().optional(),
});
export const contextEntries = z.array(
  z.string().refine((value) => {
    try {
      return attachment.safeParse(JSON.parse(value)).success;
    } catch {
      return false;
    }
  }, "Poškozená příloha kontextu"),
);
const task = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    priority: z.number(),
    depends: z.string(),
    status: z.enum([
      "Čeká",
      "Plánování",
      "Probíhá",
      "Pozastaveno",
      "Čeká na potvrzení",
      "Čeká na dostupnost poskytovatele",
      "Selhalo",
      "Dokončeno",
      "Zrušeno",
    ]),
    steps: z.array(z.string()),
    step: z.number().int().nonnegative(),
    repairs: z.number().int().nonnegative().default(0),
    intelligence: intelligence.optional(),
    testRepairs: z.number().int().min(0).max(2).optional(),
    retest: z.boolean().optional(),
    history: z.array(z.string()),
    model: z.string(),
    chat: z.string(),
    checkpoint: z.string(),
    target: z.string().optional(),
    engine: z.literal(true).optional(),
    plan: projectPlan.optional(),
    requirements: z.array(requirement).max(240).optional(),
    edit: editSession.optional(),
    context: contextEntries,
  })
  .refine((job) => {
    if (job.edit) {
      if (job.engine || job.plan) return false;
      const scope = job.edit.files ?? [];
      return (
        job.step <= scope.length &&
        job.steps.length === scope.length &&
        scope.every((file, index) => file.path === job.steps[index]) &&
        [...job.edit.edits, ...(job.edit.changes ?? [])].every((edit) =>
          scope.slice(0, job.step + 1).some((file) => file.path === edit.path),
        )
      );
    }
    if (!job.engine) return !job.plan;
    if (!job.plan) return job.step === 0 && !job.steps.length;
    const { batches, filesReady, files } = job.plan;
    const ready = Object.keys(filesReady).length;
    return (
      job.steps.length === batches.length &&
      job.steps.every((step, index) => step === batches[index].join(", ")) &&
      job.step <= batches.length &&
      (ready === batches.slice(0, job.step).flat().length ||
        (job.step === batches.length - 1 && ready === files.length))
    );
  }, "Rozpracovaný krok neodpovídá plánu");
const intent = z.enum([
  "programování",
  "analýza",
  "plán",
  "dokument",
  "data",
  "tvorba",
  "přesná úprava",
  "oprava",
  "obrázek",
  "obecný",
]);
const usage = z.object({
  time: z.number(),
  provider: z.string(),
  model: z.string(),
  mode: z.string(),
  intent: intent.optional(),
  intelligence: intelligence.optional(),
  actualModel: z.string().optional(),
  ms: z.number(),
  ok: z.boolean(),
  outcome: z
    .enum(["validated", "text", "rejected", "stopped", "upstream"])
    .optional(),
  browserTest: z.enum(["passed", "failed"]).optional(),
  http: z.number().int().optional(),
  input: z.number().optional(),
  output: z.number().optional(),
  reasoning: z.number().optional(),
  finish: z.string().optional(),
  stage: z
    .enum(["architecture", "files", "edit-plan", "edit-files"])
    .optional(),
  cost: z.number().optional(),
  estimate: z.number().optional(),
  remaining: z.string().optional(),
  reserved: z.number().optional(),
  task: z.string().optional(),
});
export const studio = z
  .object({
    mode: role.default("EDIT"),
    intelligence: intelligence.default("Instant"),
    execution: executionSettings,
    benchmarks: z.array(benchmarkResult).max(50).default([]),
    recallHistory: z.boolean().default(true),
    historyBudget: z.number().int().min(2000).max(80000).default(16000),
    route: z.enum(routes).default("Manual"),
    provider: z.string().default("OpenRouter"),
    model: z.string().optional(),
    disabled: z.array(z.string()).default([]),
    fallbackOther: z.boolean().default(false),
    tasks: z.array(task).default([]),
    usage: z.array(usage).default([]),
    budget: z.number().nonnegative().default(0),
    limit: z.number().nonnegative().default(0),
    memory: z.array(z.string()).default(["", "", "", ""]),
    remember: z.boolean().default(false),
    assistants: z.array(assistant).default(defaults),
    active: z.number().default(-1),
    prompts: z.array(z.string()).default([]),
    recent: z.array(z.string()).default([]),
  })
  .prefault({});
export type Job = z.infer<typeof task>;
export type Usage = z.infer<typeof usage>;
export type Model = {
  id: string;
  name: string;
  provider?: string;
  free: boolean;
  context_length: number;
  max?: number;
  params?: string[];
  vision?: boolean;
  pricing: Record<string, string | number>;
};
export function modelIntent(
  mode: string,
  text: string,
  stage?: Usage["stage"],
  strict = false,
  vision = false,
): z.infer<typeof intent> {
  if (vision) return "obrázek";
  if (strict) return "přesná úprava";
  if (stage === "edit-plan" || mode === "REVIEW") return "analýza";
  if (stage === "architecture" || mode === "PLAN") return "plán";
  if (mode === "DEBUG") return "oprava";
  if (
    stage ||
    /aplikac|kód|program|repozitá|\b(?:html|react|typescript|code|web)\b/i.test(
      text,
    )
  )
    return "programování";
  if (/tabulk|výpoč|statistik|graf/i.test(text)) return "data";
  if (/dokument|kapitol|odstav|přelož|smlouv/i.test(text)) return "dokument";
  if (/povíd|příběh|báseň|vymysli|kreativ/i.test(text)) return "tvorba";
  return "obecný";
}

export function rank(
  models: Model[],
  p: Project,
  text: string,
  tokens: number,
  exclude = "",
  options: {
    provider?: string;
    crossProvider?: boolean;
    mode?: string;
    strict?: boolean;
    stage?: Usage["stage"];
    vision?: boolean;
    intelligence?: Intelligence;
    unavailable?: (model: Model) => boolean;
  } = {},
) {
  const { route, usage } = p.studio;
  const mode = options.mode ?? p.studio.mode;
  const provider = options.provider ?? p.studio.provider;
  const service = (model: Model) => options.crossProvider ? model.provider ?? provider : provider;
  const modelKey = (name: string, id: string) => JSON.stringify([name, id]);
  const complex = !!options.stage || largeProject(text);
  const profile = options.intelligence ?? p.studio.intelligence;
  const purpose = modelIntent(
    mode,
    text,
    options.stage,
    options.strict,
    options.vision || route === "Vision",
  );
  // Size hints come from versioned catalog IDs, not context or brand claims.
  const parameters = (m: Model) =>
    Number(m.id.match(/(?:^|[-/])(\d+(?:\.\d+)?)b(?=[-:]|$)/i)?.[1]) || 0;
  const recent = new Map<string, Usage[]>();
  for (let index = usage.length - 1; index >= 0; index--) {
    const record = usage[index];
    if (
      (!options.crossProvider && record.provider !== provider) ||
      (options.stage ? record.stage !== options.stage : record.mode !== mode) ||
      (record.intent !== undefined && record.intent !== purpose) ||
      record.outcome === "stopped"
    )
      continue;
    for (const id of new Set([record.model, record.actualModel].filter(Boolean) as string[])) {
      const key = modelKey(record.provider, id);
      const records = recent.get(key) ?? [];
      if (records.length < 20) records.push(record);
      recent.set(key, records);
    }
  }
  const style =
    route === "Auto"
      ? purpose === "obrázek"
        ? "Vision"
        : ["programování", "oprava", "přesná úprava"].includes(purpose)
          ? "Coding"
          : purpose === "dokument"
            ? "Documents"
            : purpose === "data"
              ? "Data Analysis"
              : "Balanced"
      : route;
  function score(m: Model) {
    const records = recent.get(modelKey(service(m), m.id)) ?? [];
    const benchmarkTasks =
      purpose === "programování" ? ["html", "multi"] :
      purpose === "oprava" ? ["debug"] :
      purpose === "přesná úprava" ? ["document", "debug"] :
      purpose === "obrázek" ? ["vision"] :
      purpose === "dokument" || purpose === "analýza" ? ["analysis", "document"] :
      purpose === "data" ? ["sheet"] : ["czech"];
    const benchmarkSamples = p.studio.benchmarks.filter((entry) =>
      entry.provider === service(m) && entry.model === m.id && entry.taskId &&
      benchmarkTasks.includes(entry.taskId) &&
      (entry.outcome === "passed" || entry.outcome === "failed"),
    ).slice(0, 6);
    const benchmarkScore = benchmarkSamples.reduce((sum, entry) =>
      sum + (entry.outcome === "passed" ? 5 : -5), 0,
    ) / (benchmarkSamples.length + 2);
    const quality =
      records.reduce(
        (n, r) =>
          n +
          (r.browserTest === "passed" ? 10 : r.browserTest === "failed" ? -8 :
            r.outcome === "validated" ? 5 : r.ok ? 2 : -6) -
          (r.finish === "length" ? 5 : 0) -
          (r.output && r.reasoning ? (r.reasoning / r.output) * 4 : 0) -
          Math.min(3, r.ms / (style === "Fast" || profile === "Instant" ? 9000 : 60000)),
        0,
      ) / (records.length + 2);
    return (
      quality + benchmarkScore +
      (["programování", "oprava"].includes(purpose) && /(?:coder|codestral|starcoder|devstral)/i.test(m.id) ? 2 : 0) +
      (options.stage === "architecture" && m.params?.includes("tools") ? 1 : 0) -
      (records[0]?.remaining === "0" && Date.now() - records[0].time < 60000 ? 8 : 0) +
      (complex
        ? Math.min(3, (m.max || 0) / 12000)
        : Math.min(2, (m.max || 0) / 8000)) +
      (complex && parameters(m) >= 20 ? 2 : 0) +
      (complex && m.params?.includes("reasoning_effort") ? 1 : 0) +
      Math.min(2, m.context_length / 100000) +
      (options.strict && m.params?.includes("structured_outputs") ? 5 : 0) +
      (mode === "PLAN" && !complex && m.params?.includes("reasoning") ? 2 : 0) +
      (["Coding", "Documents", "Data Analysis"].includes(style) &&
      m.params?.includes("structured_outputs")
        ? 3
        : 0) +
      (style === "Deep Thinking" && m.params?.includes("reasoning") ? 5 : 0) +
      (profile === "Thinking" && m.params?.includes("reasoning_effort") ? 1 : 0)
    );
  }
  return models
    .filter(
      (m) =>
        m.id !== exclude &&
        !options.unavailable?.(m) &&
        m.free &&
        (!complex ||
          ((parameters(m) === 0 || parameters(m) >= 7) &&
            m.id !== "openrouter/free")) &&
        (!options.stage ||
          (m.free &&
            (!m.max || m.max >= 2048) &&
            (["Ollama", "LMStudio", "LlamaCpp"].includes(service(m)) || m.params?.includes("max_tokens")))) &&
        outputRoom(m.context_length, tokens) >= (options.stage ? 1024 : 256) &&
        ((!options.vision && style !== "Vision") || m.vision),
    )
    .map((model) => ({ model, score: score(model) }))
    .sort((a, b) => b.score - a.score)
    .map(({ model }) => model);
}
export function enqueue(p: Project, text: string, context: string[] = []) {
  const t: Job = {
    id: crypto.randomUUID(),
    description: text,
    intelligence: p.studio.intelligence,
    name: text.slice(0, 55),
    status: "Čeká",
    priority: 1,
    depends: "",
    steps: [],
    step: 0,
    repairs: 0,
    history: [],
    model: "",
    chat: p.active,
    checkpoint: "",
    context: [...context],
    ...(largeProject(text) ? { engine: true as const } : {}),
  };
  p.studio.tasks.push(t);
  return t;
}
export function record(t: Job, status: Job["status"], note: string) {
  t.status = status;
  t.history.push(new Date().toLocaleString("cs") + " · " + note);
}
export function snapshot(p: Project, name: string) {
  const refs = p.items.map(({ id, name, rev, kind, data }) => {
    const found = p.pool.find(
      (v) =>
        v.id === id &&
        v.rev === rev &&
        v.name === name &&
        JSON.stringify(data) === JSON.stringify(v.data),
    );
    if (found) return found.key;
    const key = crypto.randomUUID();
    p.pool.push({ key, id, name, kind, rev, data: structuredClone(data) });
    return key;
  });
  const point = {
    name,
    refs,
    time: new Date().toISOString(),
    id: crypto.randomUUID(),
  };
  p.points.unshift(point);
  return point.id;
}
export function contents(p: Project, id: string): Item[] {
  const point = p.points.find((x) => x.id === id);
  if (!point) throw Error("Chybí bod obnovy");
  return point.refs.map((k) => {
    const v = p.pool.find((x) => x.key === k);
    if (!v) throw Error("Chybí data bodu");
    const { name, id, rev, kind, data } = v;
    return { id, name, rev, kind, data: structuredClone(data), history: [] };
  });
}
export function restore(
  p: Project,
  id: string,
  target?: string,
  path?: string,
) {
  const items = contents(p, id);
  snapshot(p, "Před obnovením");
  const changed = items.filter((i) => !target || i.id === target);
  for (const i of changed) {
    const old = p.items.find((x) => x.id === i.id);
    if (path && old)
      i.data = {
        ...old.data,
        files: { ...old.data.files, [path]: i.data.files[path] },
      };
    i.rev =
      1 +
      Math.max(
        i.rev,
        old?.rev || 0,
        ...p.pool.filter((x) => x.id === i.id).map((x) => x.rev),
      );
  }
  p.items = target
    ? [...changed, ...p.items.filter((i) => i.id !== target)]
    : changed;
  p.panel = target || "";
}
export function indexItems(items: Item[]) {
  return items.flatMap((item) =>
    Object.entries(
      item.kind === "Aplikace"
        ? item.data.files
        : {
            "":
              item.kind === "Dokumenty"
                ? item.data.text
                : JSON.stringify(item.data.graph || item.data.sheets),
          },
    ).flatMap(([path, value]) => {
      const blocks = [];
      for (let i = 0; i < value.length; i += 850)
        blocks.push({ item, path, start: i, text: value.slice(i, i + 1000) });
      return blocks;
    }),
  );
}
