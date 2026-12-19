import { operation, propose, safePath, type Item, type Op } from "./core";
export function parseProposal(
  text: string,
  items: Item[],
  selected: string[],
): Op | undefined {
  const source = text.trim().replace(/^```json\s*|\s*```$/gi, "");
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
    if (!source.startsWith("{")) return;
    op = operation.parse(JSON.parse(source));
  }
  const refs = selected.map((x) => JSON.parse(x));
  if (op.id !== "new" && !refs.some((v) => v.id === op.id && v.rev === op.rev))
    throw Error("Cíl nebo revize není v kontextu.");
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
    throw Error("Návrh nesmí určit pozici přepisu.");
  if (op.type === "replace") {
    const selected = refs.find(
      (ref) =>
        ref.id === op.id &&
        ref.rev === op.rev &&
        (ref.path || "") === (op.path || "") &&
        ref.text === op.before,
    );
    if (selected && Number.isInteger(selected.position))
      op.position = selected.position;
  }
  propose(op, items);
  return op;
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
) {
  const params = model.params || [];
  const room =
    (model.context_length || 32768) - Math.ceil(characters / 2) - 900;
  if (room < 256) throw Error("Příliš dlouhý kontext.");
  const limit = Math.min(room, model.max || 8192, 16384);
  return {
    ...(!params.length || params.includes("max_tokens")
      ? { max_tokens: limit }
      : {}),
    ...(params.includes("reasoning")
      ? { reasoning: { effort: "low", exclude: true } }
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
