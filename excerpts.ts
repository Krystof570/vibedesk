import type { IndexedFile } from "./project-index";
import { terms } from "./project-index";
import type { Topic } from "./understanding";

const markers: Record<Topic, RegExp> = {
  language: /\blang\b|data-i18n|data-lang|translat|setLang|dataset\./i,
  form: /<form|submit|confirm|potvrz|hidden|checkValidity|reportValidity/i,
  visual: /:root|font-family|font-size|\bh1\b|\.hero|<header|body\s*\{|@media/i,
  navigation: /<nav|menu|aria-expanded/i,
};

// Several verbatim, line-aligned windows instead of one. Each window stays a
// literal slice of the source, so a patch copied from it can still be applied.
export function excerpts(
  entry: IndexedFile,
  query: string,
  topics: Topic[],
  budget: number,
  windows = 3,
) {
  const source = entry.source;
  if (source.length <= budget) return [source];
  const words = terms(query);
  const lines: { from: number; to: number; score: number }[] = [];
  let from = 0;
  for (const line of source.split("\n")) {
    const found = new Set(terms(line));
    lines.push({
      from,
      to: from + line.length + 1,
      score:
        words.filter((word) => found.has(word)).length +
        topics.filter((topic) => markers[topic].test(line)).length * 2,
    });
    from += line.length + 1;
  }
  const size = Math.floor(budget / windows);
  const chosen: [number, number][] = [];
  let left = budget;
  for (const line of [...lines].sort(
    (a, b) => b.score - a.score || a.from - b.from,
  )) {
    if (chosen.length === windows || left < 200 || (!line.score && chosen.length))
      break;
    if (chosen.some(([a, b]) => line.from >= a && line.from < b)) continue;
    let start = Math.max(0, line.from - Math.floor(size / 4));
    start = source.lastIndexOf("\n", start - 1) + 1;
    // A very long line would push the hit out of its own window.
    if (line.from - start >= Math.min(size, left)) start = line.from;
    let end = Math.min(source.length, start + Math.min(size, left));
    for (const [a, b] of chosen) {
      if (a > start && a < end) end = a;
      if (start >= a && start < b) start = b;
    }
    const newline = source.lastIndexOf("\n", end);
    if (end < source.length && newline > line.from) end = newline + 1;
    if (end <= start) continue;
    chosen.push([start, end]);
    left -= end - start;
  }
  return chosen.sort(([a], [b]) => a - b).map(([a, b]) => source.slice(a, b));
}
