import { z } from "zod";
import { sensitive } from "./core";
import { terms } from "./project-index";

export const requirement = z.object({
  id: z.string().regex(/^P\d{3}$/),
  text: z.string().min(1).max(1000),
  paths: z.array(z.string()).max(48).default([]),
});
export type Requirement = z.infer<typeof requirement>;

export function requirements(text: string): Requirement[] {
  const result: Requirement[] = [];
  for (const paragraph of text.match(/[^\n]+(?:\n+|$)|\n+/gu) ?? []) {
    let line = paragraph;
    while (line.length > 960) {
      const blank = line.lastIndexOf(" ", 960);
      const boundary = blank > 400 ? blank + 1 : 960;
      const end = /[\ud800-\udbff]/.test(line[boundary - 1])
        ? boundary - 1
        : boundary;
      result.push({
        id: "P" + String(result.length + 1).padStart(3, "0"),
        text: line.slice(0, end),
        paths: [],
      });
      line = line.slice(end);
    }
    if (line.trim() || !result.length) {
      result.push({
        id: "P" + String(result.length + 1).padStart(3, "0"),
        text: line,
        paths: [],
      });
    } else {
      const prior = result.at(-1)!;
      if (prior.text.length + line.length > 1000)
        throw Error("Zadání má příliš mnoho prázdných řádků.");
      prior.text += line;
    }
  }
  if (result.length > 240)
    throw Error("Zadání má více než 240 částí. Rozděl ho na samostatné úkoly.");
  return result;
}

export function assignRequirements(
  original: Requirement[],
  files: { path: string; purpose: string; requirements?: string[] }[],
) {
  const groups = files.map(({ path, purpose, requirements }) => ({
    path,
    words: new Set(terms(path + " " + purpose)),
    requested: new Set(requirements),
  }));
  return original.map((part) => {
    const explicit = groups
      .filter((file) => file.requested.has(part.id))
      .map((file) => file.path);
    if (explicit.length) return { ...part, paths: explicit };
    const words = terms(part.text);
    const ranked = groups
      .map((file) => ({
        path: file.path,
        score: words.filter((word) => file.words.has(word)).length,
      }))
      .sort((a, b) => b.score - a.score);
    // If the plan omitted the requirement, forward it to a real step instead of dropping it.
    const fallback =
      groups.find(({ path }) => path === "index.html") ?? groups.at(-1);
    const paths = ranked[0]?.score
      ? ranked
          .filter(({ score }) => score === ranked[0].score)
          .slice(0, 2)
          .map(({ path }) => path)
      : fallback
        ? [fallback.path]
        : [];
    return { ...part, paths };
  });
}

export function requirementsFor(parts: Requirement[], paths: string[]) {
  return parts.filter((part) =>
    part.paths.some((path) => paths.includes(path)),
  );
}

export const memoryFields = [
  "Rozhodnutí",
  "Známé chyby",
  "Původní požadavky",
  "Architektura",
  "Účel projektu",
  "Technologie",
  "Preference",
  "Rozhraní zdrojů",
  "Důležité změny",
] as const;

export function memoryContext(memory: string[], query: string, budget = 6500) {
  const words = new Set(terms(query));
  const usable = memory
    .flatMap((section, index) =>
      section
        .split("\n")
        .filter(
          (line) =>
            line.trim() &&
            !sensitive(line) &&
            !/(?:AIza[\w-]{30,}|(?:AKIA|ASIA)[A-Z0-9]{16}|Bearer\s+\S{16,}|(?:api[_-]?key|password|heslo|secret|token)["']?\s*[:=]\s*["']?\S{4,})/i.test(
              line,
            ),
        )
        .map((text) => ({
          category: memoryFields[index] ?? "Poznámky",
          text,
          score: terms(text).filter((word) => words.has(word)).length,
        })),
    )
    .sort((a, b) => b.score - a.score);
  const claims: { category: string; text: string }[] = [];
  for (const { category, text } of usable) {
    if (category.length + text.length + 45 > budget) continue;
    claims.push({ category, text });
    budget -= category.length + text.length + 45;
  }
  return claims;
}
