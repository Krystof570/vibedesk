import type { z } from "zod";
import type { executionSettings } from "./agent-settings";
import { sensitive, type Item, type Op, type Project } from "./core";
import { codeExcerpt, indexedItem, searchIndex, terms } from "./project-index";
import { indexItems, type Job } from "./studio";

export function cyclicDependency(jobs: Job[], id: string, dependency: string) {
  const visited = new Set([id]);
  while (dependency) {
    if (visited.has(dependency)) return true;
    visited.add(dependency);
    dependency = jobs.find((job) => job.id === dependency)?.depends || "";
  }
  return false;
}

export function relevantContext(
  items: Item[],
  prompt: string,
  attached: string[],
) {
  const query = new Set(
    prompt.toLocaleLowerCase("cs").match(/[\p{L}\d_.-]{3,}/gu) || [],
  );
  if (!query.size) return [];
  const chosen = new Set(
    attached.map((value) => {
      const { id, path } = JSON.parse(value);
      return id + ":" + (path || "");
    }),
  );
  const source = items
    .filter((item) => item.kind === "Aplikace")
    .flatMap((item) =>
      searchIndex(indexedItem(item), prompt)
        .slice(0, 4)
        .map(({ path, item: entry, score }) => ({
          entry: {
            item,
            path,
            start: 0,
            text: codeExcerpt(entry, prompt, 1800),
          },
          score,
        })),
    )
    .filter(({ entry }) => !sensitive(entry.text));
  const blocks = indexItems(items.filter((item) => item.kind !== "Aplikace"))
    .map((entry) => {
      const label = (entry.item.name + " " + entry.path).toLocaleLowerCase(
        "cs",
      );
      const text = entry.text.toLocaleLowerCase("cs");
      const score = [...query].reduce(
        (total, word) =>
          total + (label.includes(word) ? 5 : Number(text.includes(word))),
        0,
      );
      return { entry, score };
    })
    .filter(({ score, entry }) => score > 0 && !sensitive(entry.text))
    .concat(source)
    .sort((a, b) => b.score - a.score);
  const related: string[] = [];
  for (const { entry } of blocks) {
    const id = entry.item.id + ":" + entry.path;
    if (chosen.has(id)) continue;
    chosen.add(id);
    related.push(
      JSON.stringify({
        id: entry.item.id,
        rev: entry.item.rev,
        path: entry.path,
        name: entry.item.name,
        text: entry.text,
      }),
    );
    if (related.length === 4) break;
  }
  return related;
}

export function contextualChange(text: string) {
  const command = text.trim().replace(
    /^(?:prosím\s+)?(?:v|ve|do|na)\s+[^\r\n.!?]{0,80}?(?:`?[\p{L}\p{N}_./-]+\.(?:html?|css|[cm]?js|tsx?|jsx|md|json|txt)`?)\s+/iu,
    "",
  );
  return /^(?:prosím\s+)?(?:uprav|změň|oprav|vylepši|udělej|přepracuj|doplň|přidej|promítni|aktualizuj|přelož|zkrať|vrať)(?:\s|$)/i.test(
    command,
  );
}

export function conversationTarget(
  items: Item[],
  open: string,
  messages: Project["chats"][number]["messages"],
  text: string,
) {
  const query = text.toLocaleLowerCase("cs");
  const named = items.filter(
    ({ name }) =>
      name.length >= 4 && query.includes(name.toLocaleLowerCase("cs")),
  );
  if (named.length) return named.length === 1 ? named[0] : undefined;
  const recent = [...messages].reverse().find(({ target }) => target)?.target;
  return (
    items.find(({ id }) => id === open) ??
    items.find(({ id }) => id === recent) ??
    (items.length === 1 ? items[0] : undefined)
  );
}

export function focusedContext(item: Item, query: string) {
  const index = item.kind === "Aplikace" ? indexedItem(item) : undefined;
  if (index) {
    const text = query.toLowerCase();
    const aliases = [
      [/ceník|rozpočet|cenu|cen[uoy]/i, "pricing prices price cenik"],
      [/služb|konzultac/i, "services service sluzby"],
      [/člen|týmu|personál/i, "team staff tym"],
      [/formulář|kontakt/i, "contact form kontakt"],
      [/galeri|fotografi/i, "gallery galerie photos"],
      [/anglick|jazyk/i, "english language lang en"],
      [/navigac|menu/i, "navigation menu nav"],
    ] as const;
    const expanded = [query, ...aliases.filter(([pattern]) => pattern.test(text)).map(([, words]) => words)].join(" ");
    const explicit = [...index.entries.keys()].filter((path) =>
      text.includes(path.toLowerCase()),
    );
    const visual = /hezč|styl|barv|vzhled|typograf|rozložen|elegantn|vizuáln/i.test(text);
    const initial = explicit.length
      ? explicit
      : [
          ...(index.entries.has("index.html") && (visual || /úvod|hlavní strán/i.test(text)) ? ["index.html"] : []),
          ...(visual
            ? [...index.entries.keys()]
                .filter((path) => path.endsWith(".css"))
                .slice(0, 2)
            : []),
        ];
    const paths = searchIndex(index, expanded, initial).slice(0, 4);
    if (!paths.length) {
      const first = index.entries.entries().next().value;
      if (first) paths.push({ path: first[0], item: first[1], score: 0 });
    }
    return paths.flatMap(({ path, item: source }, index) => {
      const styleSource = visual && path.endsWith(".css");
      const budget = explicit.includes(path) || index === 0 || styleSource ? 2400 : 1150;
      const styleQuery = styleSource && /hlavní|úvod|elegantn|hezč/i.test(text)
        ? "hero header nav " + expanded : expanded;
      const excerpt = codeExcerpt(source, styleQuery, budget);
      return excerpt && !sensitive(excerpt)
        ? [
            JSON.stringify({
              id: item.id,
              rev: item.rev,
              name: item.name,
              path,
              text: excerpt,
            }),
          ]
        : [];
    });
  }
  if (item.kind !== "Dokumenty") return [];
  const search = new Set(terms(query));
  const matched = indexItems([item])
    .map((block) => ({
      ...block,
      score: terms(block.text).filter((term) => search.has(term)).length,
    }))
    .filter((block) => !sensitive(block.text))
    .sort((a, b) => b.score - a.score)[0];
  return matched
    ? [
        JSON.stringify({
          id: item.id,
          rev: item.rev,
          name: item.name,
          path: "",
          position: matched.start,
          text: matched.text,
        }),
      ]
    : [];
}

export function agentCapacity(
  project: Project,
  job: Job,
  input: number,
  limits: z.output<typeof executionSettings>,
) {
  const prior = project.studio.usage.filter((value) => value.task === job.id);
  if (prior.length >= limits.requests) return 0;
  let spent = 0;
  for (const use of prior) {
    // When usage is missing, keep the full reservation for that attempt.
    spent +=
      use.input != null && use.output != null
        ? use.input + use.output
        : (use.reserved ?? limits.tokens);
  }
  return Math.max(0, Math.min(8192, limits.tokens - spent - input));
}

export function localChange(op: Op, old: Item | undefined, next: Item) {
  if (old && op.type !== "replace" && op.type !== "cells") return false;
  if (next.kind === "Aplikace") {
    const paths = Object.keys(op.files ?? (op.path ? { [op.path]: "" } : {}));
    return (
      paths.length > 0 &&
      paths.every((path) => /\.(?:html|css|js|md|txt)$/i.test(path))
    );
  }
  return true;
}
