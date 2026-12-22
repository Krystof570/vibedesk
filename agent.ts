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
import { subtasks, topics, wantsChange, type Topic } from "./understanding";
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
  sitewide: boolean,
) {
  const all = [...index.entries];
  const homepage = index.entries.has("index.html") ? "index.html" : undefined;
  const preferred = pages[0] ?? homepage;
  const linked = (path: string) =>
    (index.dependencies.get(path) ?? []).filter((name) => /\.(?:[cm]?[jt]sx?|css)$/i.test(name));
  const found: string[] = [];
  for (const topic of wanted) {
    if (topic === "form") {
      const forms = all
        .filter(([, entry]) => /<form\b/i.test(entry.source))
        .map(([path]) => path);
      const hosts = [...new Set([...pages.filter((path) => forms.includes(path)), ...forms])]
        .slice(0, sitewide ? 3 : 1);
      for (const host of hosts) found.push(host, ...linked(host));
    } else if (topic === "language") {
      const scripts = all
        .filter(
          ([path, entry]) =>
            /\.[cm]?[jt]sx?$/.test(path) &&
            /\blang|i18n|translat|jazyk/i.test(entry.source),
        )
        .map(([path]) => path);
      if (preferred) found.push(preferred);
      const candidates = [...new Set([...(preferred ? linked(preferred) : []), ...scripts])]
        .filter((path) => scripts.includes(path));
      found.push(...candidates.slice(0, sitewide ? 3 : 1));
    } else if (preferred) found.push(preferred, ...linked(preferred));
  }
  if (sitewide) {
    // Sample the pages that actually use the shared script or stylesheet.
    for (const path of [...new Set(found)]) {
      if (/\.html?$/i.test(path)) continue;
      const dependents = index.dependents.get(path) ?? [];
      found.push(...dependents.filter((name) => /\.html?$/i.test(name)).slice(0, 5));
    }
  }
  // Styles decide visibility and layout, scripts decide behaviour.
  const order = (path: string) =>
    wanted.includes("visual") && path.endsWith(".css") ? 0 : 1;
  return [...new Set(found)].sort((a, b) => order(a) - order(b));
}

export function focusedContext(item: Item, query: string, contextBudget = 12000) {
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
    const explicit = [...index.entries.keys()]
      .map((path) => ({ path, at: text.indexOf(path.toLowerCase()) }))
      .filter(({ at }) => at >= 0)
      .sort((a, b) => a.at - b.at || b.path.length - a.path.length)
      .filter(({ path, at }, i, hits) =>
        !hits.some((hit, prior) =>
          prior < i && hit.at <= at && hit.at + hit.path.length >= at + path.length,
        ),
      )
      .map(({ path }) => path);
    const search = expanded.replace(/\.(?:html?|css|[cm]?[jt]sx?|md|json|txt|svg)\b/gi, "");
    const ranked = searchIndex(index, search, explicit);
    const expandedWords = terms(search);
    const pages = [
      ...explicit,
      ...(/úvod|hlavní strán/i.test(text) ? ["index.html"] : []),
      // A page is "named" by its file name or title, not by any word in it.
      ...[...index.entries]
        .filter(([path, entry]) => {
          if (!/\.html?$/i.test(path)) return false;
          const title = /<title>([^<|–-]+)/i.exec(entry.source)?.[1] ?? "";
          const names = terms(path.replace(/\.html?$/i, "") + " " + title);
          return expandedWords.some((word) => names.includes(word));
        })
        .map(([path]) => path),
    ].filter((path) => index.entries.has(path));
    const sitewide = /napříč|všech\p{L}*\s+(?:strán|podstrán|soubor)|cel(?:ý|ého|ém)\s+(?:web|projekt)|all pages/iu.test(text);
    const wide = sitewide || explicit.length > 4 || subtasks(query).length > 1 || wanted.length > 1;
    const namedPages = explicit.filter((path) => /\.html?$/i.test(path));
    const linked = explicit.length && !namedPages.length && !sitewide
      ? []
      : topicFiles(index, wanted, [...new Set([...namedPages, ...pages.filter((p) => /\.html?$/i.test(p))])], sitewide);
    const candidates = [...new Set([...explicit, ...linked, ...pages, ...ranked.map(({ path }) => path)])];
    const paths = candidates.slice(0, Math.min(wide ? 10 : 4, Math.max(1, Math.floor(contextBudget / 700))));
    if (!paths.length && index.entries.size)
      paths.push(index.entries.keys().next().value!);
    // Include JSON escaping and metadata in the source budget. Split the
    // budget across the selected files before large sources can consume it.
    let room = Math.min(contextBudget, wide ? 12000 : 7200);
    const encoder = new TextEncoder();
    return paths.flatMap((path, position) => {
      const source = index.entries.get(path)!;
      const primary =
        position === 0 || explicit.includes(path) || linked.includes(path);
      const share = Math.floor(room / (paths.length - position));
      const budget = Math.min(room - 200, primary ? 2400 : 1150, share - 220);
      if (budget < 300) return [];
      const styleQuery =
        path.endsWith(".css") && /hlavní|úvod|elegantn|hezč/i.test(text)
          ? "hero header nav " + expanded
          : path.endsWith(".css") && wanted.includes("form")
            ? "form input confirmation success hidden " + expanded
            : expanded;
      return excerpts(source, styleQuery, wanted, budget).flatMap((excerpt) => {
        if (!excerpt || sensitive(excerpt)) return [];
        const value = JSON.stringify({
            id: item.id,
            rev: item.rev,
            name: item.name,
            path,
            text: excerpt,
          });
        const size = encoder.encode(value).length + 1;
        if (size > room) return [];
        room -= size;
        return [value];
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
