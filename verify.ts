import { problems } from "./app/diagnostics";
import type { WebAssets } from "./web-assets";
import { subtasks } from "./understanding";

// Deterministic evidence about a proposed change. It can show that a change is
// certainly incomplete or ineffective; an empty result does not prove success.
type Files = Record<string, string>;
const removal = /(?<![\p{L}])(?:odstraň|smaž|zruš|skryj|vymaž)/iu;

export function requestedValues(request: string) {
  const found = new Set<string>();
  // Only values the change should introduce: the new side of "na X", or what
  // an explicit addition names.
  const quoted = /[„"“»]([^„“”"«»\n]{2,80})[“”"«]/gu;
  for (const match of request.matchAll(quoted)) {
    const lead = request.slice(0, match.index);
    const sentence = lead.slice(Math.max(lead.lastIndexOf(". "), 0));
    if (
      /(?<![\p{L}])na\s*$/iu.test(lead) ||
      (/(?<![\p{L}])(?:přidej|doplň|vytvoř|nazvi|pojmenuj)/iu.test(sentence) &&
        !removal.test(sentence))
    )
      found.add(match[1]);
  }
  for (const match of request.matchAll(
    /(?<![\p{L}])(?:na|za)\s+(\d[\d \u00a0]*\s?(?:Kč|CZK|€|%)|#[\da-f]{3}(?:[\da-f]{3})?)(?![\p{L}\d])/giu,
  ))
    found.add(match[1]);
  return [...found];
}

const flat = (text: string) =>
  text.replace(/&nbsp;|\u00a0/g, " ").replace(/\s+/g, " ").toLowerCase();

// Class and id selectors added to CSS that nothing in the project can match.
function deadSelectors(before: Files, after: Files) {
  const names = (files: Files) =>
    new Set(
      Object.entries(files)
        .filter(([path]) => path.endsWith(".css"))
        .flatMap(([, css]) =>
          [
            ...css
              .replace(/\/\*[\s\S]*?\*\/|url\([^)]*\)|(["'])[^"'\n]*\1/g, "")
              .replace(/\{[^{}]*\}/g, "{}")
              .matchAll(/[.#](-?[_a-zA-Z][\w-]*)/g),
          ].map((match) => match[0]),
        ),
    );
  const old = names(before);
  const added = [...names(after)].filter((name) => !old.has(name));
  const users = Object.entries(after)
    .filter(([path]) => !path.endsWith(".css"))
    .map(([, text]) => text)
    .join("\n");
  const dead = added.filter((name) => {
    const word = new RegExp(
      "(?<![\\w-])" + name.slice(1) + "(?![\\w-])",
    );
    return !word.test(users);
  });
  return { added, dead };
}

export function verifyChange(request: string, before: Files, after: Files, assets?: WebAssets) {
  const issues: string[] = [];
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  if (![...paths].some((path) => before[path] !== after[path]))
    return ["Návrh nic nemění."];
  const changed = [...paths].filter((path) => before[path] !== after[path]);
  for (const task of subtasks(request)) {
    const mentioned = [...paths].filter((path) => task.toLowerCase().includes(path.toLowerCase()));
    const scope = mentioned.length ? mentioned : changed;
    const next = flat(scope.map((path) => after[path] ?? "").join("\n"));
    for (const value of requestedValues(task)) {
      if (!next.includes(flat(value))) {
        const where = mentioned.length ? " v " + mentioned.join(", ") : "";
        issues.push("Ve výsledku chybí požadovaná hodnota „" + value + "“" + where + ".");
      }
    }
  }
  const { added, dead } = deadSelectors(before, after);
  if (dead.length && dead.length === added.length)
    issues.push(
      "Nové styly se neprojeví, stránka nemá prvky pro " +
        dead.slice(0, 5).join(", ") +
        ".",
    );
  const known = new Set(
    problems(before, assets).map(({ path, detail }) => path + " " + detail),
  );
  for (const { path, detail } of problems(after, assets))
    if (!known.has(path + " " + detail)) issues.push(path + " · " + detail);
  return issues.slice(0, 6);
}

const marker = "Oprav neúspěšný návrh úpravy.";
// A bounded follow-up that keeps the original wording and adds the evidence.
export function repairPrompt(request: string, issues: string[], limit: number) {
  const prior = request.startsWith(marker)
    ? /Pokus (\d+)\.\nPůvodní zadání: ([\s\S]*?)\nZjištěné problémy:/.exec(
        request,
      )
    : null;
  const attempt = prior ? Number(prior[1]) + 1 : 1;
  if (attempt > limit) return;
  return (
    marker +
    " Pokus " +
    attempt +
    ".\nPůvodní zadání: " +
    (prior?.[2] ?? request) +
    "\nZjištěné problémy: " +
    issues.join(" ") +
    "\nNajdi příčinu a vrať nový úplný návrh proti současnému zdroji."
  );
}

export function originalRequest(request: string) {
  return (
    /Původní zadání: ([\s\S]*?)\nZjištěné problémy:/.exec(request)?.[1] ??
    request
  );
}
