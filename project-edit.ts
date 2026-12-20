import { z } from "zod";
import {
  operation,
  propose,
  safePath,
  sensitive,
  type Item,
  type Op,
} from "./core";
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
const plannedFiles = z
  .array(
    z.object({
      path,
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
  checks: z.array(previewCheck).max(6).default([]),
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
) {
  const index = indexedItem(item);
  const related = searchIndex(index, description);
  const best = related
    .slice(0, 14)
    .map(({ path, item: entry }) => interfaces(path, entry));
  const map = [...index.entries].slice(0, 200).map(([path, entry]) => ({
    path,
    typ: entry.type,
    používá: index.dependencies.get(path)?.slice(0, 8),
  }));
  return (
    "Navrhni cílenou úpravu existující aplikace v nejvýše " +
    max +
    " souborech. " +
    'Vrať JSON {"files":[{"path":"existující cesta","purpose":"Co přesně upravit","requirements":["P001"]}]}. Každá cesta jen jednou, v pořadí oprav. Kód zatím nepiš. ' +
    "\nPožadavky s ID: " +
    JSON.stringify(parts.map(({ id, text }) => ({ id, text }))) +
    "\nMapa souborů (data): " +
    JSON.stringify(map) +
    "\nRozhraní relevantních souborů (data): " +
    JSON.stringify(best)
  );
}

export function readEditPlan(text: string, item: Item, maximum: number) {
  try {
    const raw = JSON.parse(
      text.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, "$1"),
    );
    const files = plannedFiles.parse(raw.files);
    if (
      files.length > maximum ||
      files.some(({ path }) => !Object.hasOwn(item.data.files, path))
    )
      throw Error(
        "Plán editace navrhuje cesty mimo existující aplikaci nebo překračuje limit kroků.",
      );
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
) {
  const file = session.files?.[step];
  if (!file) throw Error("Chybí cesta dalšího kroku úprav.");
  const index = indexedItem(item);
  const requirements = requirementsFor(parts, [file.path]);
  const query =
    file.purpose + " " + requirements.map((part) => part.text).join(" ");
  const entry = index.entries.get(file.path)!;
  const source = codeExcerpt(entry, query, 6600);
  if (!source.trim() || sensitive(source))
    throw Error("Cílový úryvek je prázdný nebo může obsahovat citlivý údaj.");
  const refs = [
    ...new Set([
      ...(index.dependencies.get(file.path) ?? []),
      ...(index.dependents.get(file.path) ?? []),
    ]),
  ];
  // A later step sees the public declarations of any dependency already changed in the draft.
  const draft = session.edits.length
    ? indexedItem(propose(editProposal(session), [item]))
    : index;
  const context = refs
    .slice(0, 12)
    .map((path) => interfaces(path, draft.entries.get(path)!));
  return {
    instruction:
      "Uprav výhradně " +
      file.path +
      " a zachovej původní id, rev i ostatní obsah. " +
      "Vrať přesnou operaci replace nebo replaceBatch. Úryvky before kopíruj doslova. Oba konce řetězce musí být v přiloženém kontextu. " +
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
  const merged = propose(editProposal({ ...session, edits: result }), [item]);
  const known = new Set(
    problems(item.data.files).map(({ path, detail }) => path + " " + detail),
  );
  const issues = problems(merged.data.files).filter(
    ({ path, detail }) => !known.has(path + " " + detail),
  );
  if (issues.length)
    throw new ProposalError(
      "Úprava přidala problém: " +
        issues
          .slice(0, 3)
          .map(({ path, detail }) => path + " · " + detail)
          .join(", "),
    );
  return result;
}
