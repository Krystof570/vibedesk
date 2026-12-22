import type { z } from "zod";
import type { executionSettings } from "./agent-settings";
import { sensitive, type Item, type Op, type Project } from "./core";
import {
  codeExcerpt,
  indexedItem,
  searchIndex,
  terms,
  type ProjectIndex,
} from "./project-index";
import { excerpts } from "./excerpts";
import { topics, wantsChange, type Topic } from "./understanding";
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
  return wantsChange(command);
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

// Which files a change to each topic usually has to touch.
function topicFiles(
  index: ProjectIndex,
  wanted: Topic[],
  pages: string[],
) {
  const all = [...index.entries];
  const page =
    pages[0] ?? (index.entries.has("index.html") ? "index.html" : all[0]?.[0]);
  const linked = (path: string) => index.dependencies.get(path) ?? [];
  const found: string[] = [];
  for (const topic of wanted) {
    if (topic === "form") {
      const forms = all
        .filter(([, entry]) => /<form\b/i.test(entry.source))
        .map(([path]) => path);
      const host = forms.find((path) => pages.includes(path)) ?? forms[0];
      if (host) found.push(host, ...linked(host));
    } else if (topic === "language") {
      const scripts = all
        .filter(
          ([path, entry]) =>
            /\.[cm]?[jt]sx?$/.test(path) &&
            /\blang|i18n|translat|jazyk/i.test(entry.source),
        )
        .map(([path]) => path);
      found.push(...scripts, ...(page ? [page] : []));
    } else if (page) found.push(page, ...linked(page));
  }
  // Styles decide visibility and layout, scripts decide behaviour.
  const order = (path: string) =>
    wanted.includes("visual") && path.endsWith(".css") ? 0 : 1;
  return [...new Set(found)].sort((a, b) => order(a) - order(b));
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
    const wanted = topics(query);
    const expanded = [
      query,
      ...aliases
        .filter(([pattern]) => pattern.test(text))
        .map(([, words]) => words),
    ].join(" ");
    const explicit = [...index.entries.keys()].filter((path) =>
      text.includes(path.toLowerCase()),
    );
    const ranked = searchIndex(index, expanded, explicit);
    const pages = [
      ...explicit,
      ...(/úvod|hlavní strán/i.test(text) ? ["index.html"] : []),
      // A page is "named" by its file name or title, not by any word in it.
      ...[...index.entries]
        .filter(([path, entry]) => {
          if (!/\.html?$/i.test(path)) return false;
          const title = /<title>([^<|–-]+)/i.exec(entry.source)?.[1] ?? "";
          const names = terms(path.replace(/\.html?$/i, "") + " " + title);
          return terms(expanded).some((word) => names.includes(word));
        })
        .map(([path]) => path),
    ].filter((path) => index.entries.has(path));
    const linked = explicit.length
      ? []
      : topicFiles(index, wanted, [...new Set(pages)]);
    const first = linked.length ? linked : pages;
    const paths = [
      ...new Set([...explicit, ...first, ...ranked.map(({ path }) => path)]),
    ].slice(0, 4);
    if (!paths.length && index.entries.size)
      paths.push(index.entries.keys().next().value!);
    // A fixed ceiling keeps the request small however large the project is.
    let room = 7200;
    return paths.flatMap((path, position) => {
      const source = index.entries.get(path)!;
      const primary =
        position === 0 || explicit.includes(path) || linked.includes(path);
      const budget = Math.min(room, primary ? 2400 : 1150);
      if (budget < 300) return [];
      const styleQuery =
        path.endsWith(".css") && /hlavní|úvod|elegantn|hezč/i.test(text)
          ? "hero header nav " + expanded
          : path.endsWith(".css") && wanted.includes("form")
            ? "form input confirmation success hidden " + expanded
            : expanded;
      return excerpts(source, styleQuery, wanted, budget).flatMap((excerpt) => {
        if (!excerpt || sensitive(excerpt)) return [];
        room -= excerpt.length;
        return [
          JSON.stringify({
            id: item.id,
            rev: item.rev,
            name: item.name,
            path,
            text: excerpt,
          }),
        ];
      });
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
