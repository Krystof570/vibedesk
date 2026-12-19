import { propose, type Item, type Op } from "../core";

export function exactCommand(text: string) {
  const quotes = '„([^“]+)“|"([^"\n]+)"|`([^`\n]+)`';
  const command = new RegExp(
    "^(?:nahraď|nahraďte|změň)(?:\\s+(?:přesně|pouze|jen|text))*\\s+(?:" +
      quotes +
      ")\\s+(?:na|za|textem)\\s+(?:" +
      quotes +
      '|„“|""|``)\\.?$',
    "iu",
  );
  const match = command.exec(text.trim());
  if (match)
    return {
      before: match[1] ?? match[2] ?? match[3],
      value: match[4] ?? match[5] ?? match[6] ?? "",
    };
}

export function localReplacement(
  items: Item[],
  selected: string[],
  before: string,
  value: string,
): Op {
  if (selected.length !== 1)
    throw Error(
      "Připoj jeden soubor nebo označený text, ve kterém se má náhrada provést.",
    );
  const ref = JSON.parse(selected[0]);
  const item = items.find((item) => item.id === ref.id && item.rev === ref.rev);
  if (!item || (item.kind !== "Dokumenty" && item.kind !== "Aplikace"))
    throw Error("Cíl se změnil. Připoj jeho aktuální verzi.");
  const at = ref.text.indexOf(before);
  if (
    !before ||
    before === value ||
    at === -1 ||
    ref.text.indexOf(before, at + 1) !== -1
  )
    throw Error(
      "Hledaný text se musí v připojeném úryvku vyskytovat právě jednou a náhrada se má lišit.",
    );
  const op: Op = {
    type: "replace",
    id: ref.id,
    rev: ref.rev,
    path: ref.path,
    before,
    value,
  };
  if (Number.isInteger(ref.position)) op.position = ref.position + at;
  propose(op, items);
  return op;
}
