import { outputRoom, promptTokens } from "./context-window";
import type { Intelligence } from "./agent-settings";
import { anchorPatch } from "./anchor";
import { operation, propose, safePath, type Item, type Op } from "./core";
export class ProposalError extends Error {}

export function parseProposal(
  text: string,
  items: Item[],
  selected: string[],
  strict = false,
  staged = false,
): Op | undefined {
  const trimmed = text.trim().replace(/^\uFEFF/, "");
  const source =
    trimmed.match(/^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i)?.[1].trim() ??
    (strict ? undefined : fencedOperation(trimmed)) ??
    trimmed;
  let op: Op;
  if (source.startsWith("@@APP ")) {
    const [header, ...body] = source.split(/\r?\n/);
    const files: Record<string, string> = Object.create(null);
    let path = "",
      lines: string[] = [];
    if (body.pop() !== "@@DONE") throw Error("Chybí konec aplikace.");
    for (const line of body) {
      if (
        line.startsWith("@@APP ") ||
        line === "@@DONE" ||
        (path && line.startsWith("@@FILE "))
      )
        throw Error("Neplatná hranice bloku souboru.");
      if (!path && line.startsWith("@@FILE ")) {
        path = line.slice(7).trim();
        lines = [];
      } else if (path && line === "@@END") {
        if (Object.hasOwn(files, path) || !lines.join("").trim())
          throw Error("Duplicitní nebo prázdný soubor.");
        files[path] = lines.join("\n");
        path = "";
      } else if (path) lines.push(line);
      else if (line.trim()) throw Error("Chybná struktura souborů.");
    }
    if (path) throw Error("Neúplný soubor.");
    op = operation.parse({
      ...JSON.parse(header.slice(6)),
      type: "files",
      files,
    });
  } else {
    if (!source.startsWith("{")) {
      if (strict)
        throw new ProposalError(
          "Model nevrátil strukturovanou náhradu pro označený text.",
        );
      return;
    }
    try {
      op = operation.parse(JSON.parse(source));
    } catch (error) {
      if (strict)
        throw new ProposalError(
          "Návrh má neúplný JSON nebo chybějící údaje o cíli.",
        );
      throw error;
    }
  }
  if (op.type === "projectEdit")
    throw new ProposalError(
      "Souborové změny připravuje a ověřuje projektový agent.",
    );
  const refs = selected.map((x) => JSON.parse(x));
  if (op.id !== "new" && !refs.some((v) => v.id === op.id && v.rev === op.rev))
    throw new ProposalError("Cíl nebo revize není v kontextu.");
  if (op.type === "deleteFile") {
    const current = items.find((item) => item.id === op.id);
    const file = op.path && current?.data.files[op.path];
    const attached =
      typeof file === "string" &&
      refs.some(
        (ref) =>
          ref.id === op.id &&
          ref.rev === op.rev &&
          ref.path === op.path &&
          ref.text === file,
      );
    if (!attached)
      throw Error("Připoj celý aktuální soubor, který se má odebrat.");
  }
  if (
    op.graph &&
    !refs.some((v) => v.id === op.graph?.source) &&
    !items.some(
      (i) => i.id === op.id && i.data.graph?.source === op.graph?.source,
    )
  )
    throw Error("Připoj zdrojovou tabulku.");
  // Only the UI can anchor repeated selections. Model output cannot choose an offset.
  if (op.position !== undefined)
    throw new ProposalError("Návrh nesmí určit pozici přepisu.");
  if (strict && (op.type !== "replace" || refs.length !== 1))
    throw new ProposalError(
      "Pro označený text je povolena jedna cílená náhrada.",
    );
  const reanchor = (edit: {
    path?: string;
    before?: string;
    value?: string;
  }) => {
    const { before, value } = edit;
    if (!before || value === undefined) return;
    const own = refs.filter(
      (ref) =>
        ref.id === op.id &&
        ref.rev === op.rev &&
        (ref.path || "") === (edit.path || "") &&
        typeof ref.text === "string",
    );
    if (own.some((ref) => ref.text.includes(before))) return;
    const found = own
      .map((ref) => anchorPatch(ref.text, before, value))
      .filter((match) => !!match);
    if (new Set(found.map((match) => match.before)).size === 1)
      Object.assign(edit, found[0]);
  };
  if (op.type === "replace") reanchor(op);
  if (op.type === "replaceBatch") op.edits?.forEach(reanchor);
  if (op.type === "replace") {
    const ref = refs.find(
      (ref) =>
        ref.id === op.id &&
        ref.rev === op.rev &&
        (ref.path || "") === (op.path || "") &&
        op.before &&
        typeof ref.text === "string" &&
        ref.text.includes(op.before),
    );
    if (!ref || !op.before)
      throw new ProposalError(
        "Původní úryvek nebo soubor nesouhlasí s připojeným výběrem.",
      );
    if (Number.isInteger(ref.position)) {
      const offset = ref.text.indexOf(op.before);
      if (ref.text.indexOf(op.before, offset + 1) !== -1)
        throw new ProposalError(
          "Úryvek je ve výběru vícekrát. Označ přesnější text.",
        );
      op.position = ref.position + offset;
    }
  }
  if (
    op.type === "replaceBatch" &&
    !op.edits?.every(({ path, before }) =>
      refs.some(
        (ref) =>
          ref.id === op.id &&
          ref.rev === op.rev &&
          ref.path === path &&
          ref.text.includes(before),
      ),
    )
  ) {
    throw new ProposalError(
      "Pro každou náhradu připoj odpovídající zdrojový soubor.",
    );
  }
  if (!staged) propose(op, items);
  return op;
}
// A short explanation around one fenced operation is a common model habit.
// Accept it only when exactly one block is a complete, valid operation.
function fencedOperation(text: string) {
  if (text.startsWith("{") || text.startsWith("@@APP ")) return;
  const blocks = [
    ...text.matchAll(/^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gim),
  ].flatMap((match) => {
    try {
      const value = JSON.parse(match[1]);
      return typeof value?.id === "string" && operation.safeParse(value).success
        ? [match[1].trim()]
        : [];
    } catch {
      return [];
    }
  });
  return blocks.length === 1 ? blocks[0] : undefined;
}
export function finishError(reason: string) {
  switch (reason) {
    case "":
    case "stop":
      return "";
    case "length":
      return "Vyčerpán limit tokenů včetně uvažování.";
    case "content_filter":
      return "Poskytovatel zastavil odpověď kvůli filtru obsahu.";
    case "tool_calls":
      return "Model požaduje nepodporované volání nástroje.";
    default:
      return "Poskytovatel ukončil odpověď (" + reason + ").";
  }
}
export function outputOptions(
  model: { context_length?: number; max?: number; params?: string[] },
  characters: number,
  targeted = false,
  profile?: Intelligence,
  simpleAnswer = false,
) {
  const params = model.params || [];
  const room = outputRoom(model.context_length, promptTokens(characters));
  if (room < 256) throw Error("Příliš dlouhý kontext.");
  const limit = Math.min(room, model.max || 8192, profile === "Instant" && simpleAnswer ? 2048 : 16384);
  return {
    ...(!params.length || params.includes("max_tokens")
      ? { max_tokens: limit }
      : {}),
    ...(params.includes("reasoning")
      ? {
          reasoning:
            (targeted || (profile === "Instant" && simpleAnswer)) && !params.includes("reasoning_effort")
              ? { enabled: false, exclude: true }
              : { effort: profile === "Thinking" && !targeted && params.includes("reasoning_effort") ? "medium" : "low", exclude: true },
        }
      : {}),
  };
}

// Keep only complete blocks from an interrupted batch. Reparse and validate the
// combined proposal before review. Never concatenate fragments inside a file.
export function completedPrefix(text: string) {
  const source = text.trimStart();
  if (!source.startsWith("@@APP ") || source.trimEnd().endsWith("@@DONE"))
    return "";
  const lines = source.split(/\r?\n/);
  const known = new Set<string>();
  let path = "";
  let hasContent = false;
  let completed = 0;
  try {
    operation
      .pick({ id: true, rev: true, name: true })
      .parse(JSON.parse(lines[0].slice(6)));
  } catch {
    return "";
  }
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!path) {
      if (!line) continue;
      if (!line.startsWith("@@FILE ")) break;
      path = line.slice(7).trim();
      if (!safePath(path) || known.has(path)) break;
      hasContent = false;
    } else if (line === "@@END") {
      if (!hasContent) break;
      known.add(path);
      path = "";
      completed = i;
    } else if (line.startsWith("@@FILE ") || line === "@@DONE") break;
    else if (line.trim()) hasContent = true;
  }
  return completed > 0 ? lines.slice(0, completed + 1).join("\n") + "\n" : "";
}
