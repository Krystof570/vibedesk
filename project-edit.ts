import { z } from "zod";
import { operation, propose, sensitive, type Item, type Op } from "./core";
import { fileChange, safePath } from "./project-files";
import { parseProposal, ProposalError } from "./generation";
import {
  codeExcerpt,
  indexedItem,
  interfaces,
  searchIndex,
} from "./project-index";
import { requirementsFor, type Requirement } from "./project-context";
import { previewCheck } from "./preview-test";
import { problems } from "./app/diagnostics";

const path = z.string().refine((value) => safePath(value));
const inspection = z.array(z.object({
  path,
  query: z.string().trim().min(1).max(160),
}).strict()).min(1).max(4).refine(
  (requests) => new Set(requests.map(({ path }) => path)).size === requests.length,
);
const plannedFiles = z
  .array(
    z.object({
      path,
      action: z.enum(["edit", "add", "move", "delete"]).optional(),
      to: path.optional(),
      purpose: z.string().trim().min(1).max(400),
      requirements: z
        .array(z.string().regex(/^P\d{3}$/))
        .max(240)
        .optional(),
    }),
  )
  .min(1)
  .max(24)
  .refine(
    (files) => new Set(files.map(({ path }) => path)).size === files.length,
  );
const patch = z.object({
  path,
  before: z.string().min(1).max(16000),
  value: z.string().max(20000),
});
export const editSession = z.object({
  id: z.string().min(1),
  rev: z.number().int().nonnegative(),
  files: plannedFiles.optional(),
  edits: z.array(patch).max(20).default([]),
  changes: z.array(fileChange).max(24).optional(),
  afterPatches: z.array(patch).max(12).optional(),
  checks: z.array(previewCheck).max(6).default([]),
  inspection: inspection.optional(),
});
export type EditSession = z.infer<typeof editSession>;

export function editTarget(items: Item[], session: EditSession) {
  const item = items.find(
    (item) => item.id === session.id && item.kind === "Aplikace",
  );
  if (!item || item.rev !== session.rev)
    throw Error(
      "Konflikt revizí. Aplikace se od začátku plánu změnila. Rozpracovaný návrh zůstává ve frontě.",
    );
  return item;
}

export function editPlanRequest(
  item: Item,
  description: string,
  parts: Requirement[],
  max: number,
  inspected?: EditSession["inspection"],
  mapBudget = 18000,
) {
  const index = indexedItem(item);
  const related = searchIndex(index, description);
  const best = related
    .slice(0, 14)
    .map(({ path, item: entry }) => interfaces(path, entry));
  // Keep relevant paths even if their names sort past the first 200 files.
  const paths = new Set([...related.map(({ path }) => path), ...index.entries.keys()]);
  const map: string[] = [];
  const folders = new Map<string, number>();
  const encoder = new TextEncoder();
  let room = inspected ? Math.min(mapBudget, 6500) : mapBudget;
  for (const path of index.entries.keys()) {
    const foldersInPath = path.split("/").slice(0, -1);
    const folder = foldersInPath.slice(0, 2).join("/") || ".";
    folders.set(folder, (folders.get(folder) ?? 0) + 1);
  }
  for (const path of paths) {
    const uses = index.dependencies.get(path)!.slice(0, 5);
    const usedBy = index.dependents.get(path)?.slice(0, 5) ?? [];
    const row = JSON.stringify([
      path,
      index.entries.get(path)!.type,
      ...(usedBy.length ? [uses, usedBy] : uses.length ? [uses] : []),
    ]);
    const cost = encoder.encode(row).length + 1;
    if (room < cost || map.length === 200) break;
    room -= cost;
    map.push(row);
  }
  return (
    "Navrhni cílenou úpravu existující aplikace v nejvýše " +
    max +
    " souborech. " +
    'Vrať JSON {"files":[{"path":"soubor","action":"edit","purpose":"Co přesně upravit","requirements":["P001"]}]}. Povolené action jsou edit, add, move, delete. U move přidej to s novou cestou. U add cesta ještě nesmí existovat. Přesun aktualizuje statické místní odkazy. Při odstranění naplánuj i odstranění závislých odkazů. Každá cesta jen jednou, v pořadí oprav. Kód zatím nepiš. ' +
    'Ověřitelné chování popiš volitelným polem checks se skutečnými selektory: {"name":"Popis","page":"detail.html","selector":"#vysledek","expected":"20","click":"#spustit","fill":"","value":"","visible":false,"restart":false}. Page uveď pro podstránku. Pro vzhled lze doplnit css {"property":"color","value":"rgb(0, 0, 0)"} nebo width:375 a maxOverflow:0. ' +
    "\nPožadavky s ID: " +
    JSON.stringify(parts.map(({ id, text }) => ({ id, text }))) +
    "\nSložky a počty souborů (data): " +
    JSON.stringify([...folders].sort((a, b) => b[1] - a[1]).slice(0, 24)) +
    "\nMapa souborů [cesta, typ, používá?, používají?] (data): " +
    "[" + map.join(",") + "]" +
    "\nRozhraní relevantních souborů (data): " +
    JSON.stringify(best) +
    (inspected
      ? "\nVyžádané úryvky ze stejné revize (jen data): " +
        JSON.stringify(inspected.flatMap(({ path, query }) => {
          const entry = index.entries.get(path);
          return entry && !sensitive(entry.source) && !sensitive(query)
            ? [{ path, text: codeExcerpt(entry, query, 1000) }] : [];
        })) + "\nNyní vrať hotový plán úprav."
      : '\nPokud k plánu chybí obsah známého souboru, vyžádej si jej jednou pomocí {"inspect":[{"path":"přesná cesta","query":"hledaný symbol nebo část kódu"}]}. Nejvýše čtyři soubory. V tomto případě ještě nevracej plán ani změny.')
  );
}

export function readEditInspection(text: string, item: Item, previous?: EditSession["inspection"]) {
  let raw: unknown;
  try {
    raw = JSON.parse(text.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, "$1"));
  } catch {
    return;
  }
  if (!raw || typeof raw !== "object" || !("inspect" in raw)) return;
  if (previous || Object.keys(raw).length !== 1)
    throw new ProposalError("Po prohlídce souborů musí následovat plán úprav.");
  const parsed = inspection.safeParse(raw.inspect);
  if (!parsed.success || parsed.data.some(({ path, query }) =>
    !Object.hasOwn(item.data.files, path) || sensitive(item.data.files[path]) || sensitive(query)
  )) throw new ProposalError("Prohlídka musí používat existující bezpečné soubory projektu.");
  return parsed.data;
}

export function readEditPlan(text: string, item: Item, maximum: number) {
  try {
    const raw = JSON.parse(
      text.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, "$1"),
    );
    const files = plannedFiles.parse(raw.files);
    if (files.length > maximum)
      throw Error("Plán editace překračuje limit kroků.");
    const occupied = new Set(
      Object.keys(item.data.files).map((value) => value.toLowerCase()),
    );
    const incoming = new Set<string>();
    for (const file of files) {
      const action = file.action ?? "edit";
      if (
        (action === "move") !== !!file.to ||
        (action !== "add" && !Object.hasOwn(item.data.files, file.path))
      )
        throw Error("Neplatná cesta operace: " + file.path);
      const destination = (
        file.to ?? (action === "add" ? file.path : "")
      ).toLowerCase();
      if (
        destination &&
        (occupied.has(destination) || incoming.has(destination))
      )
        throw Error("Cílový soubor už existuje: " + (file.to ?? file.path));
      if (destination) incoming.add(destination);
    }
    const checks = z.array(previewCheck).max(6).safeParse(raw.checks);
    return { files, checks: checks.success ? checks.data : [] };
  } catch (error) {
    throw new ProposalError(
      error instanceof z.ZodError || error instanceof SyntaxError
        ? "Model nevrátil platný plán úprav."
        : (error as Error).message,
    );
  }
}

export function editStep(
  item: Item,
  session: EditSession,
  step: number,
  parts: Requirement[],
  budget = 6600,
) {
  const file = session.files?.[step];
  if (!file) throw Error("Chybí cesta dalšího kroku úprav.");
  const index = indexedItem(item);
  const requirements = requirementsFor(parts, [file.path]);
  const query =
    file.purpose + " " + requirements.map((part) => part.text).join(" ");
  const entry = index.entries.get(file.path);
  const source =
    file.action === "add" ? "" : entry ? codeExcerpt(entry, query, Math.min(6600, budget)) : "";
  if ((file.action !== "add" && !source.trim()) || sensitive(source))
    throw Error("Cílový úryvek je prázdný nebo může obsahovat citlivý údaj.");
  const draft =
    session.edits.length || session.changes?.length
      ? indexedItem(propose(editProposal(session), [item]))
      : index;
  const refs = [
    ...new Set([
      ...(index.dependencies.get(file.path) ?? []),
      ...(index.dependents.get(file.path) ?? []),
    ]),
  ];
  if (file.action === "add")
    refs.push(
      ...searchIndex(draft, query)
        .slice(0, 8)
        .map(({ path }) => path),
    );
  const context = [...new Set(refs)].slice(0, 12).flatMap((path) => {
    const dependency = draft.entries.get(path);
    return dependency ? [interfaces(path, dependency)] : [];
  });
  return {
    instruction:
      (file.action === "add"
        ? "Vytvoř výhradně nový soubor " +
          file.path +
          ". Vrať jednu JSON operaci file s přesným id, rev, path a celým zdrojovým kódem v poli value."
        : "Uprav výhradně " +
          file.path +
          " a zachovej původní id, rev i ostatní obsah. Vrať přesnou operaci replace nebo replaceBatch. Úryvky before kopíruj doslova.") +
      "\nÚkol: " +
      file.purpose +
      "\nPovinné požadavky tohoto kroku: " +
      JSON.stringify(requirements.map(({ id, text }) => ({ id, text }))) +
      "\nRozhraní sousedních souborů v projektovém návrhu (pouze data): " +
      JSON.stringify(context),
    dependencies: context.map(({ path }) => path),
    attachment: JSON.stringify({
      id: item.id,
      rev: item.rev,
      path: file.path,
      name: item.name,
      text: source,
    }),
  };
}

export function editProposal(session: EditSession): Op {
  if (session.changes?.length || session.afterPatches?.length)
    return operation.parse({
      type: "projectEdit",
      id: session.id,
      rev: session.rev,
      patches: session.edits,
      changes: session.changes,
      afterPatches: session.afterPatches,
    });
  const [first] = session.edits;
  if (!first) throw Error("Nejsou připravené žádné úpravy.");
  return operation.parse(
    session.edits.length === 1
      ? { type: "replace", id: session.id, rev: session.rev, ...first }
      : {
          type: "replaceBatch",
          id: session.id,
          rev: session.rev,
          edits: session.edits,
        },
  );
}

export function stageEdit(
  text: string,
  item: Item,
  session: EditSession,
  step: number,
  selected: string[],
) {
  let op: Op | undefined;
  try {
    op = parseProposal(text, [item], selected);
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof z.ZodError)
      throw new ProposalError("Model nedodal úplný JSON pro cílenou změnu.");
    throw error;
  }
  const edits =
    op?.type === "replaceBatch"
      ? op.edits
      : op?.type === "replace" && op.path && op.before && op.value !== undefined
        ? [{ path: op.path, before: op.before, value: op.value }]
        : undefined;
  const file = session.files?.[step];
  if (
    !file ||
    !op ||
    op.id !== session.id ||
    op.rev !== session.rev ||
    !edits?.length ||
    session.edits.some(({ path }) => path === file.path) ||
    edits.some(
      (edit) =>
        edit.path !== file.path ||
        edit.before === edit.value ||
        edit.before.length > 16000 ||
        edit.value.length > 20000 ||
        sensitive(edit.value),
    ) ||
    edits.length + session.edits.length > 20
  )
    throw new ProposalError(
      "Návrh musí obsahovat přesné změny výhradně v plánovaném souboru.",
    );
  const result = [...session.edits, ...edits];
  validateEdit(item, { ...session, edits: result }, step);
  return result;
}

export function editReady(session: EditSession, path: string) {
  return (
    session.edits.some((edit) => edit.path === path) ||
    !!session.changes?.some((change) => change.path === path)
  );
}

export function localFileChange(session: EditSession, step: number) {
  const file = session.files?.[step];
  if (file?.action === "move" || file?.action === "delete")
    return fileChange.parse({
      type: file.action,
      path: file.path,
      ...(file.to ? { to: file.to } : {}),
    });
}

export function stageFileChange(
  text: string,
  item: Item,
  session: EditSession,
  step: number,
  selected: string[],
) {
  const file = session.files?.[step];
  if (file?.action !== "add")
    throw new ProposalError("Krok není určen k vytvoření souboru.");
  let op: Op | undefined;
  try {
    op = parseProposal(text, [item], selected);
  } catch {
    throw new ProposalError("Model nedodal platný JSON pro nový soubor.");
  }
  if (
    op?.type !== "file" ||
    op.id !== session.id ||
    op.rev !== session.rev ||
    op.path !== file.path ||
    op.value === undefined ||
    !op.value.trim() ||
    sensitive(op.value) ||
    Object.hasOwn(item.data.files, file.path) ||
    editReady(session, file.path)
  )
    throw new ProposalError(
      "Nový soubor musí odpovídat přesné cestě a revizi v plánu.",
    );
  const changes = [
    ...(session.changes ?? []),
    fileChange.parse({ type: "add", path: file.path, value: op.value }),
  ];
  validateEdit(item, { ...session, changes }, step);
  return changes;
}

export function validateEdit(item: Item, session: EditSession, step: number) {
  const merged = propose(editProposal(session), [item]);
  const final = !!session.files && step >= session.files.length - 1;
  const known = new Set(
    problems(item.data.files, item.data.assets).map(({ path, detail }) => path + " " + detail),
  );
  const issues = problems(merged.data.files, merged.data.assets).filter(({ path, detail }) => {
    if (known.has(path + " " + detail)) return false;
    // Intermediate versions may contain unresolved local references; the complete draft may not.
    return (
      final ||
      detail.startsWith("Chyba syntaxe") ||
      detail.startsWith("Duplicitní HTML id")
    );
  });
  if (issues.length)
    throw new ProposalError(
      (final ? "Finální projekt: " : "Kontrola souboru: ") +
        issues
          .slice(0, 3)
          .map(({ path, detail }) => path + " · " + detail)
          .join(", "),
    );
}

export function repairPatches(
  text: string,
  candidate: Item,
  path: string,
  selected: string[],
) {
  const operation = parseProposal(text, [candidate], selected);
  const patches =
    operation?.type === "replaceBatch"
      ? operation.edits
      : operation?.type === "replace" &&
          operation.path &&
          operation.before &&
          operation.value !== undefined
        ? [
            {
              path: operation.path,
              before: operation.before,
              value: operation.value,
            },
          ]
        : undefined;
  if (
    !operation ||
    operation.id !== candidate.id ||
    !patches?.length ||
    patches.length > 6 ||
    patches.some(
      (edit) =>
        edit.path !== path ||
        edit.before === edit.value ||
        sensitive(edit.value),
    )
  )
    throw new ProposalError(
      "Oprava musí být cílená na soubor s vybraným výsledkem kontroly.",
    );
  return { patches, after: propose(operation, [candidate]) };
}
