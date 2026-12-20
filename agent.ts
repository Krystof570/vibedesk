import type { z } from "zod";
import type { executionSettings } from "./agent-settings";
import { sensitive, type Item, type Op, type Project } from "./core";
import { codeExcerpt, indexedItem, searchIndex } from "./project-index";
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
