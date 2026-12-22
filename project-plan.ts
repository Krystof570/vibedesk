import { z } from "zod";
import { previewCheck } from "./preview-test";
import { operation, safePath, type Op } from "./core";
import { ProposalError, parseProposal } from "./generation";
import { buildIndex, interfaces, scanFile } from "./project-index";
import { requirementsFor, type Requirement } from "./project-context";
import { problems } from "./app/diagnostics";
import { withViewport } from "./site-guidance";
import { designContract } from "./web-design";

const path = z
  .string()
  .regex(/^[\w-]+(?:\/[\w-]+)*\.[a-z]+$/i)
  .refine(
    (value) => safePath(value) && /\.(?:html|css|js|md|txt)$/i.test(value),
  );
const domId = z.string().regex(/^[A-Za-z][\w:-]{0,79}$/);
const publicFunction = z.object({
  name: z.string().regex(/^[A-Za-z_$][\w$]{0,79}$/),
  args: z.array(z.string().trim().min(1).max(64)).max(12),
  returns: z.string().trim().min(1).max(120),
});
const fileContract = z.object({
  exports: z.array(publicFunction).max(24).optional(),
  dom: z
    .array(
      z.object({
        id: domId,
        tag: z
          .string()
          .regex(/^[a-z][a-z0-9-]*$/)
          .optional(),
      }),
    )
    .max(60)
    .optional(),
});
const file = z.object({
  path,
  purpose: z.string().trim().min(1).max(240),
  needs: z.array(path).max(16),
  contract: fileContract.optional(),
  requirements: z
    .array(z.string().regex(/^P\d{3}$/))
    .max(240)
    .optional(),
});
const manifest = z.object({
  name: z.string().trim().min(1).max(80),
  summary: z.string().trim().min(1).max(2000),
  files: z.array(file).min(2).max(48),
  storage: z
    .object({
      key: z.string().trim().min(1).max(80),
      shape: z.string().trim().min(1).max(550),
    })
    .optional(),
  navigation: z
    .array(z.object({ trigger: domId, section: domId }))
    .max(24)
    .optional(),
});
const optionalChecks = z.array(previewCheck).max(6);
export const projectPlanResponseSchema = z.toJSONSchema(manifest.extend({
  checks: optionalChecks.optional(),
}));
type Manifest = z.infer<typeof manifest>;

function order(plan: Manifest): { sorted: Manifest["files"]; issue?: string } {
  const remaining = new Map(plan.files.map((file) => [file.path, file]));
  if (
    new Set(plan.files.map(({ path }) => path.toLowerCase())).size !==
    plan.files.length
  )
    return { sorted: [], issue: "Plán obsahuje duplicitní cesty." };
  if (!remaining.has("index.html"))
    return { sorted: [], issue: "V plánu chybí vstupní soubor index.html." };
  for (const { path, needs } of plan.files) {
    const missing = needs.find((dependency) => !remaining.has(dependency));
    if (missing)
      return {
        sorted: [],
        issue: "Chybějící závislost: " + path + " používá " + missing + ".",
      };
  }
  const sorted: Manifest["files"] = [];
  while (remaining.size) {
    const next = [...remaining.values()].find(({ needs }) =>
      needs.every((dependency) => !remaining.has(dependency)),
    );
    if (!next)
      return {
        sorted: [],
        issue:
          "Plán obsahuje cyklus nebo závisí na cyklu v těchto cestách: " +
          [...remaining.keys()].slice(0, 8).join(", ") +
          ".",
      };
    sorted.push(next);
    remaining.delete(next.path);
  }
  return { sorted };
}

export const projectPlan = manifest
  .extend({
    checks: optionalChecks.default([]),
    batches: z.array(z.array(path).min(1).max(3)).min(1).max(24),
    filesReady: z.record(path, z.string().min(1).max(100000)),
  })
  .refine((plan) => {
    const { sorted } = order(plan);
    const paths = plan.batches.flat();
    const ready = Object.keys(plan.filesReady);
    const boundary =
      ready.length === paths.length ||
      plan.batches.some(
        (_, index) =>
          plan.batches.slice(0, index).flat().length === ready.length,
      );
    return (
      boundary &&
      sorted.length === paths.length &&
      sorted.every((file, index) => file.path === paths[index]) &&
      ready.every((path) => paths.slice(0, ready.length).includes(path))
    );
  }, "Poškozený plán nebo rozpracované soubory");
export type ProjectPlan = z.infer<typeof projectPlan>;

export function largeProject(text: string) {
  return (
    /vytvoř|postav|vybuduj|create|build/i.test(text) &&
    /aplikac|dashboard|kanban|správc|workspace|app\b|vícestránkov.{0,8} (?:web|prezentac)/i.test(
      text,
    ) &&
    (/komplex|rozsáhl|vícestránkov|[4-9] soubor|\d{2} soubor/i.test(text) ||
      (text.length >= 180 && /dashboard|kanban|statistik|zakázk/i.test(text)))
  );
}

export function readProjectPlan(text: string, steps: number): ProjectPlan {
  try {
    const source = text
      .trim()
      .replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, "$1");
    const payload = JSON.parse(source);
    const plan = manifest.parse(payload);
    const checks = optionalChecks.safeParse(payload.checks);
    // Links between HTML pages are navigation, not a build order. Keep any
    // unknown target for validation and all actual asset/import dependencies.
    const knownPaths = new Set(plan.files.map(({ path }) => path));
    for (const file of plan.files) if (/\.html$/i.test(file.path))
      file.needs = file.needs.filter((path) => !knownPaths.has(path) || !/\.html$/i.test(path));
    const { sorted, issue } = order(plan);
    if (issue) throw Error(issue);
    const batches: string[][] = [];
    for (let index = 0; index < sorted.length; index += 2)
      batches.push(sorted.slice(index, index + 2).map((file) => file.path));
    if (batches.length > steps)
      throw Error("Plán překračuje limit kroků v Agent Studio.");
    return projectPlan.parse({
      ...plan,
      checks: checks.success ? checks.data : [],
      batches,
      filesReady: {},
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const location = error.issues[0]?.path.map(String).join(".");
      throw new ProposalError(
        "Model nevrátil platný plán projektu" +
          (location ? " · neplatná hodnota v poli " + location : "") +
          ". Připravené soubory zůstaly uložené.",
      );
    }
    throw new ProposalError(
      error instanceof SyntaxError
        ? "Model nevrátil platný plán projektu. Připravené soubory zůstaly uložené."
        : (error as Error).message,
    );
  }
}

export function stageRequest(
  plan: ProjectPlan,
  step: number,
  requirements: Requirement[],
) {
  const paths = plan.batches[step];
  const files = plan.files.filter(({ path }) => paths.includes(path));
  const dependencies = [...new Set(files.flatMap(({ needs }) => needs))].filter(
    (path) => Object.hasOwn(plan.filesReady, path),
  );
  const applicable = requirementsFor(requirements, paths);
  const inputs = dependencies.map((path) =>
    interfaces(path, scanFile(path, plan.filesReady[path])),
  );
  const moduleFiles = [...files, ...plan.files.filter(({ path }) => dependencies.includes(path))]
    .filter(({ contract }) => contract?.exports?.length)
    .map(({ path, contract }) => ({ path, exports: contract!.exports }));
  return (
    "Vrať právě " +
    paths.length +
    " souborů, jejichž cesty jsou " +
    paths.join(", ") +
    ". " +
    "Technický souhrn projektu: " +
    plan.summary +
    "\nPovinné požadavky tohoto kroku (úplné znění, zachovej jejich přesná rozhraní): " +
    JSON.stringify(applicable.map(({ id, text }) => ({ id, text }))) +
    "\nSoubory tohoto kroku a jejich rozhraní: " +
    JSON.stringify(files) +
    "\nMapa projektu (data): " +
    JSON.stringify(plan.files.map(({ path, purpose }) => ({ path, purpose }))) +
    "\nSpolečná data a navigace: " +
    JSON.stringify({ storage: plan.storage, navigation: plan.navigation }) +
    "\nRelevantní hotové závislosti a jejich rozhraní (pouze data): " +
    JSON.stringify(inputs) +
    designContract(plan.filesReady) +
    (moduleFiles.length
      ? "\nSmluvené ES moduly: " + JSON.stringify(moduleFiles) +
        ". V uvedených modulech deklaruj exportované funkce pomocí export a dodrž podpisy. HTML načítá tyto vstupy výhradně přes script type=module, případně prostřednictvím jiného modulu s přesným importem. Neměň je na klasické skripty."
      : "\nPokud plán používá klasický script bez importu, nevkládej do něj export ani import.") +
    '\nVrať pouze úplné soubory tohoto kroku v blocích @@APP {"id":"new","rev":0}, @@FILE, @@END, @@DONE. Nevytvářej jiné soubory. Použij prosté HTML, CSS a JavaScript bez sítě a npm, relativní lokální cesty včetně přípon. Pokud používáš import, zachovej přesný název, default a signaturu z dostupného rozhraní závislosti. Ve vstupním HTML vlož klasické skripty v pořadí závislostí až za prvky stránky, nebo použij jeden vstupní script type="module" s importy. Vynech vysvětlování.'
  );
}

export function stageFiles(text: string, plan: ProjectPlan, step: number) {
  const op = parseProposal(text, [], [], false, true);
  const files =
    op?.type === "files"
      ? op.files
      : op?.type === "file" && op.path && op.value
        ? { [op.path]: op.value }
        : undefined;
  const paths = plan.batches[step];
  if (
    !paths ||
    !files ||
    op?.id !== "new" ||
    op.rev !== 0 ||
    Object.keys(files).length !== paths.length ||
    paths.some(
      (path) =>
        !files[path]?.trim() ||
        files[path].length > 100000 ||
        Object.hasOwn(plan.filesReady, path),
    )
  )
    throw new ProposalError(
      "Výstup nemá přesně úplné soubory tohoto kroku. Hotové dávky zůstaly uložené.",
    );

  const next = { ...plan.filesReady, ...files };
  const lookup = Object.fromEntries(
    plan.files.map(({ path }) => [path, next[path] || ""]),
  );
  const issues = [
    ...contractProblems(plan, lookup, step === plan.batches.length - 1),
    ...problems(lookup),
  ].slice(0, 4);
  if (issues.length)
    throw new ProposalError(
      "Kontrola souborů: " +
        issues.map(({ path, detail }) => path + " · " + detail).join(", "),
    );
  return next;
}

export function contractProblems(
  plan: ProjectPlan,
  files: Record<string, string>,
  complete: boolean,
) {
  const index = buildIndex(files);
  const issues: { path: string; detail: string }[] = [];
  const projectElements = complete
    ? [...index.entries.values()].flatMap((entry) => entry.elements)
    : undefined;
  for (const file of plan.files) {
    if (!file.contract) continue;
    const entry = index.entries.get(file.path);
    if (!entry?.source.trim()) continue;
    for (const contract of file.contract.exports ?? []) {
      if (!entry.exports.has(contract.name)) {
        issues.push({
          path: file.path,
          detail: "Chybí smluvený export " + contract.name,
        });
        continue;
      }
      const signature = entry.symbols.find(
        (symbol) => symbol.name === contract.name && symbol.exported,
      );
      if (
        signature?.parameters !== undefined &&
        signature.parameters !== contract.args.length
      )
        issues.push({
          path: file.path,
          detail:
            "Nesedí počet parametrů exportu " +
            contract.name +
            " (" +
            signature.parameters +
            " místo " +
            contract.args.length +
            ")",
        });
    }
    // A JS module may declare DOM it consumes. Validate that requirement once
    // the pages exist. An HTML file's own declared elements remain file-scoped.
    const elements = /\.html$/i.test(file.path) ? entry.elements : projectElements;
    for (const { id, tag } of elements ? file.contract.dom ?? [] : []) {
      if (
        !elements!.some(
          (element) => element.id === id && (!tag || element.tag === tag),
        )
      )
        issues.push({
          path: file.path,
          detail: "Chybí smluvený prvek #" + id + (tag ? " (" + tag + ")" : ""),
        });
    }
  }
  if (projectElements && plan.navigation?.length) {
    for (const { trigger, section } of plan.navigation) {
      if (
        !projectElements.some((element) => element.id === trigger) ||
        !projectElements.some((element) => element.id === section)
      )
        issues.push({
          path: "index.html",
          detail:
            "Chybí prvek navigace #" + trigger + " nebo panel #" + section,
        });
    }
  }
  return issues;
}

export function releaseProposal(plan: ProjectPlan): Op {
  return operation.parse({
    type: "files",
    id: "new",
    rev: 0,
    name: plan.name,
    files: withViewport(plan.filesReady),
  });
}
