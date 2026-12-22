import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import type { SyntaxNode } from "@lezer/common";
import type { Item } from "./core";

const js = javascript({ typescript: true }).language.parser;
const jsx = javascript({ typescript: true, jsx: true }).language.parser;
const language = /\.[cm]?[jt]sx?$/i;
const stop = new Set(
  "vytvor uprav pridej zmen app aplikace existujici this function const class return export import the and with pro jako podle ktery nejake upravit".split(
    " ",
  ),
);

export function terms(text: string) {
  return [
    ...new Set(
      text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/([a-z\d])([A-Z])/g, "$1 $2")
        .toLowerCase()
        .match(/[\p{L}\d_]{3,}/gu) ?? [],
    ),
  ].filter((word) => !stop.has(word));
}

type SymbolEntry = {
  name: string;
  kind: string;
  signature: string;
  parameters?: number;
  line: number;
  pos: number;
  exported: boolean;
};
type Reference = {
  value: string;
  local: boolean;
  names: string[];
  start: number;
  navigation?: boolean;
};
const htmlParser = html().language.parser;
export type IndexedFile = {
  source: string;
  type: "Kód" | "Dokumentace" | "Konfigurace" | "Testy";
  symbols: SymbolEntry[];
  elements: { id: string; tag: string; section?: string }[];
  exports: Set<string>;
  wildcard: boolean;
  references: Reference[];
  identifiers: Map<string, number[]>;
  words: Set<string>;
  lines: number[];
};
function lineNumber(lines: number[], pos: number) {
  let left = 0,
    right = lines.length;
  while (left + 1 < right) {
    const middle = (left + right) >> 1;
    if (lines[middle] <= pos) left = middle;
    else right = middle;
  }
  return left + 1;
}

function codeType(path: string): IndexedFile["type"] {
  if (
    /(?:^|\/)(?:test|tests|__tests__|spec)(?:\/|$)|\.(?:test|spec)\./i.test(
      path,
    )
  )
    return "Testy";
  if (
    /\.(?:md|mdx|txt|rst|adoc)$|(?:^|\/)(?:README|LICENSE)(?:\.|$)/i.test(path)
  )
    return "Dokumentace";
  if (/\.(?:json|jsonc|toml|yaml|yml|ini)$|(?:^|[/.])config\./i.test(path))
    return "Konfigurace";
  return "Kód";
}

export function scanFile(path: string, source: string): IndexedFile {
  const lines = [0];
  for (let i = source.indexOf("\n"); i >= 0; i = source.indexOf("\n", i + 1))
    lines.push(i + 1);
  const symbols: SymbolEntry[] = [],
    references: Reference[] = [];
  const identifiers = new Map<string, number[]>();
  const elements: IndexedFile["elements"] = [];
  const exported = new Set<string>();
  let wildcard = false;
  const reference = (
    value: string,
    start: number,
    asset = false,
    names: string[] = [],
    navigation?: boolean,
  ) => {
    if (!value || /^(?:data:|blob:|#)/i.test(value)) return;
    references.push({
      value,
      names,
      start,
      navigation,
      local:
        !/^(?:[\w+.-]+:|\/\/)/.test(value) && (asset || /^[./]/.test(value)),
    });
  };
  if (language.test(path)) {
    const tree = (/x$/i.test(path) ? jsx : js).parse(source);
    const get = (node: { from: number; to: number }) =>
      source.slice(node.from, node.to);
    function parameterCount(params: SyntaxNode) {
      let count = 0;
      let parameter = false;
      for (let child = params.firstChild; child; child = child.nextSibling) {
        if (child.name === ")" || child.name === "(") continue;
        if (child.name === ",") {
          count += Number(parameter);
          parameter = false;
        } else parameter = true;
      }
      return count + Number(parameter);
    }
    function symbol(node: SyntaxNode, definition: SyntaxNode, kind: string) {
      const params = node.getChild("ParamList");
      const name = get(definition);
      const exportDeclaration =
        node.parent?.name === "ExportDeclaration" ? node.parent : undefined;
      if (exportDeclaration && !exportDeclaration.getChild("default"))
        exported.add(name);
      symbols.push({
        name,
        kind,
        line: lineNumber(lines, definition.from),
        pos: definition.from,
        signature: (name + (params ? get(params) : ""))
          .replace(/\s+/g, " ")
          .slice(0, 180),
        parameters: params ? parameterCount(params) : undefined,
        exported: node.parent?.name === "ExportDeclaration",
      });
    }
    tree.iterate({
      enter(ref) {
        const node = ref.node;
        switch (ref.name) {
          case "ImportDeclaration":
          case "ExportDeclaration": {
            const specifier = node.getChild("String");
            const names: string[] = [];
            if (ref.name === "ImportDeclaration") {
              if (
                node.getChild("VariableDefinition") &&
                !get(node).includes("*")
              )
                names.push("default");
              const group = node.getChild("ImportGroup");
              for (
                let child = group?.firstChild;
                child;
                child = child.nextSibling
              )
                if (
                  ["VariableName", "VariableDefinition"].includes(child.name) &&
                  child.prevSibling?.name !== "as"
                )
                  names.push(get(child));
            } else {
              if (node.getChild("default")) exported.add("default");
              if (node.getChild("Star")) {
                const alias = node.getChild("VariableName");
                if (alias) exported.add(get(alias));
                else wildcard = true;
              }
              const group = node.getChild("ExportGroup");
              for (
                let child = group?.firstChild;
                child;
                child = child.nextSibling
              ) {
                if (child.name !== "VariableName") continue;
                if (child.prevSibling?.name !== "as") names.push(get(child));
                if (child.nextSibling?.name !== "as") {
                  const name = get(child);
                  exported.add(name);
                  symbols.push({
                    name,
                    kind: "export",
                    signature: name,
                    line: lineNumber(lines, child.from),
                    pos: child.from,
                    exported: true,
                  });
                }
              }
              const variable = node.getChild("VariableDeclaration");
              if (
                variable?.getChild("ObjectPattern") ||
                variable?.getChild("ArrayPattern")
              )
                wildcard = true;
            }
            if (specifier)
              reference(
                get(specifier).slice(1, -1),
                specifier.from + 1,
                false,
                names,
              );
            break;
          }
          case "FunctionDeclaration":
          case "ClassDeclaration":
          case "InterfaceDeclaration":
          case "TypeAliasDeclaration":
          case "MethodDeclaration":
          case "Property": {
            const def =
              node.getChild("VariableDefinition") ??
              node.getChild("TypeDefinition") ??
              node.getChild("PropertyDefinition");
            if (def && (ref.name !== "Property" || node.getChild("ParamList")))
              symbol(
                node,
                def,
                {
                  FunctionDeclaration:
                    /^[A-Z]/.test(get(def)) && /x$/i.test(path)
                      ? "komponenta"
                      : "funkce",
                  ClassDeclaration: "třída",
                  InterfaceDeclaration: "rozhraní",
                  TypeAliasDeclaration: "typ",
                  MethodDeclaration: "metoda",
                  Property: "metoda",
                }[ref.name]!,
              );
            break;
          }
          case "VariableDeclaration": {
            for (const def of node.getChildren("VariableDefinition")) {
              const value = def.nextSibling?.nextSibling;
              if (
                value &&
                ["ArrowFunction", "FunctionExpression"].includes(value.name)
              ) {
                const params = value.getChild("ParamList");
                symbol(
                  node,
                  def,
                  /^[A-Z]/.test(get(def)) && /x$/i.test(path)
                    ? "komponenta"
                    : "funkce",
                );
                if (params) {
                  symbols.at(-1)!.signature = (get(def) + get(params))
                    .replace(/\s+/g, " ")
                    .slice(0, 180);
                  symbols.at(-1)!.parameters = parameterCount(params);
                }
              } else symbol(node, def, "proměnná");
            }
            break;
          }
          case "CallExpression": {
            const callee = node.firstChild;
            const arg = node.getChild("ArgList")?.getChild("String");
            if (arg && callee && ["import", "require"].includes(get(callee)))
              reference(get(arg).slice(1, -1), arg.from + 1);
            break;
          }
          case "VariableName":
          case "VariableDefinition":
          case "PropertyName":
          case "PropertyDefinition":
          case "TypeDefinition":
          case "TypeName":
          case "JSXIdentifier": {
            const name = get(ref);
            const list = identifiers.get(name) ?? [];
            list.push(ref.from);
            identifiers.set(name, list);
            break;
          }
        }
      },
    });
  } else if (/\.html?$/i.test(path)) {
    htmlParser.parse(source).iterate({
      enter(ref) {
        if (ref.name !== "OpenTag" && ref.name !== "SelfClosingTag") return;
        const node = ref.node;
        const tag = node.getChild("TagName");
        const name = tag ? source.slice(tag.from, tag.to).toLowerCase() : "";
        const attributes = new Map<string, string>();
        for (const attr of node.getChildren("Attribute")) {
          const key = attr.getChild("AttributeName");
          const value =
            attr.getChild("AttributeValue") ??
            attr.getChild("UnquotedAttributeValue");
          if (!key || !value) continue;
          const label = source.slice(key.from, key.to).toLowerCase();
          const raw = source.slice(value.from, value.to);
          const quoted = raw[0] === '"' || raw[0] === "'";
          const valueText = quoted ? raw.slice(1, -1) : raw;
          attributes.set(label, valueText);
          if (
            (label === "src" && ["script", "img"].includes(name)) ||
            (label === "href" && name === "link")
          )
            reference(valueText, value.from + Number(quoted), true);
          if (
            label === "href" &&
            name === "a" &&
            !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(valueText) &&
            /(?:\.html?|\/)(?:[#?]|$)/i.test(valueText)
          )
            reference(valueText, value.from + Number(quoted), true, [], true);
        }
        const id = attributes.get("id") ?? "";
        const section = attributes.get("data-section");
        if (id || section) elements.push({ id, tag: name, section });
      },
    });
  } else if (/\.css$/i.test(path)) {
    for (const m of source.matchAll(
      /@import\s+(?:url\(\s*)?["']([^"']+)["']/gi,
    ))
      reference(m[1], m.index + m[0].lastIndexOf(m[1]), true);
  }
  return {
    source,
    type: codeType(path),
    symbols,
    elements,
    exports: exported,
    wildcard,
    references,
    identifiers,
    lines,
    words: new Set(terms(source)),
  };
}

export function resolveReference(
  files: Record<string, string>,
  from: string,
  value: string,
) {
  try {
    const url = new URL(value, new URL(from, "https://workspace.invalid/"));
    if (url.origin !== "https://workspace.invalid") return;
    const path = decodeURIComponent(url.pathname.slice(1));
    return [
      path,
      ...(path.endsWith("/") || !path ? [path + "index.html"] : []),
      ...[
        ".js",
        ".jsx",
        ".ts",
        ".tsx",
        ".json",
        ".css",
        "/index.js",
        "/index.ts",
        "/index.tsx",
      ].map((ext) => path + ext),
    ].find((candidate) => Object.hasOwn(files, candidate));
  } catch {
    return undefined;
  }
}

export type ProjectIndex = {
  entries: Map<string, IndexedFile>;
  dependencies: Map<string, string[]>;
  dependents: Map<string, string[]>;
  files: Record<string, string>;
  parsed: number;
};
export function buildIndex(
  files: Record<string, string>,
  previous?: ProjectIndex,
): ProjectIndex {
  let parsed = 0;
  const entries = Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, text]) => {
      const prior = previous?.entries.get(path);
      if (prior?.source === text) return [path, prior] as const;
      parsed++;
      return [path, scanFile(path, text)] as const;
    });
  const dependencies = new Map<string, string[]>(),
    dependents = new Map<string, string[]>();
  for (const [path, item] of entries) {
    const linked = [
      ...new Set(
        item.references
          .filter((ref) => ref.local)
          .map((ref) => resolveReference(files, path, ref.value))
          .filter((value): value is string => !!value && value !== path),
      ),
    ];
    dependencies.set(path, linked);
    for (const link of linked)
      dependents.set(link, [...(dependents.get(link) ?? []), path]);
  }
  return { entries: new Map(entries), dependencies, dependents, files, parsed };
}
const cache = new WeakMap<Item, ProjectIndex>();
export function indexedItem(item: Item) {
  const old = cache.get(item);
  if (old?.files === item.data.files) return old;
  const index = buildIndex(item.data.files, old);
  cache.set(item, index);
  return index;
}

export function occurrences(index: ProjectIndex, name: string) {
  return [...index.entries].flatMap(([path, entry]) =>
    (entry.identifiers.get(name) ?? []).map((pos) => ({
      path,
      pos,
      line: lineNumber(entry.lines, pos),
    })),
  );
}

export function searchIndex(
  index: ProjectIndex,
  query: string,
  pinned: string[] = [],
) {
  const words = terms(query);
  const pinnedPaths = new Set(pinned);
  const byPath = new Map(
    [...index.entries].map(([path, item]) => {
      const pathWords = new Set(terms(path));
      const symbols = new Set(item.symbols.flatMap(({ name }) => terms(name)));
      return [path, {
        path,
        item,
        score:
          (pinnedPaths.has(path) ? 100 : 0) +
          words.reduce(
            (score, word) =>
              score +
              (pathWords.has(word) ? 13 : 0) +
              (symbols.has(word) ? 9 : 0) +
              (item.words.has(word) ? 2 : 0),
            0,
          ),
      }];
    }),
  );
  const neighbors = new Set<string>();
  const direct = [...byPath.values()]
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
  for (const { path } of direct)
    for (const peer of [
      ...(index.dependencies.get(path) ?? []),
      ...(index.dependents.get(path) ?? []),
    ])
      neighbors.add(peer);
  return [...byPath.values()]
    .map((entry) => ({
      ...entry,
      score: entry.score + (neighbors.has(entry.path) ? 3 : 0),
    }))
    .filter((entry) => entry.score || !words.length)
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
}

export function codeExcerpt(entry: IndexedFile, query: string, budget: number) {
  if (entry.source.length <= budget) return entry.source;
  const words = terms(query);
  const hit =
    entry.symbols.find(({ name }) =>
      terms(name).some((term) => words.includes(term)),
    )?.pos ??
    words
      .map((term) => entry.source.toLowerCase().indexOf(term))
      .find((pos) => pos >= 0) ??
    0;
  const start = Math.max(0, hit - Math.floor(budget / 5));
  const lineStart = start ? entry.source.lastIndexOf("\n", start - 1) + 1 : 0;
  // Keep the hit inside the excerpt even when the file has a minified line.
  const from = hit - lineStart < budget ? lineStart : start;
  return entry.source.slice(from, from + budget);
}

export function interfaces(path: string, entry: IndexedFile) {
  return {
    path,
    importy: entry.references.slice(0, 16).map((ref) => ref.value),
    exporty: [...entry.exports].slice(0, 24),
    ...(entry.elements.length ? { prvky: entry.elements.slice(0, 60) } : {}),
    rozhraní: entry.symbols
      .filter((s) => s.exported || s.kind !== "proměnná")
      .slice(0, 20)
      .map(({ signature }) => signature),
  };
}

export function missingExports(index: ProjectIndex) {
  const issues: { path: string; detail: string }[] = [];
  for (const [path, entry] of index.entries)
    for (const ref of entry.references) {
      if (!ref.local || !ref.names.length) continue;
      const underlying = resolveReference(index.files, path, ref.value);
      const target = underlying ? index.entries.get(underlying) : undefined;
      if (
        !target?.source.trim() ||
        target.wildcard ||
        !underlying ||
        !language.test(underlying)
      )
        continue;
      for (const name of ref.names) {
        if (!target.exports.has(name))
          issues.push({
            path,
            detail: "Import " + name + " chybí v " + underlying,
          });
        if (issues.length >= 50) return issues;
      }
    }
  return issues;
}

export function relocateReferences(
  files: Record<string, string>,
  moves: ReadonlyMap<string, string>,
) {
  const rewritten = { ...files };
  if (!moves.size) return rewritten;
  for (const [path, source] of Object.entries(files)) {
    const sourcePath = moves.get(path) ?? path;
    for (const ref of scanFile(path, source).references.sort(
      (a, b) => b.start - a.start,
    )) {
      if (!ref.local) continue;
      const resolved = resolveReference(files, path, ref.value);
      if (!resolved || (path === sourcePath && !moves.has(resolved))) continue;
      const target = moves.get(resolved) ?? resolved;
      const from = sourcePath.split("/").slice(0, -1);
      const to = target.split("/");
      let common = 0;
      while (
        common < from.length &&
        common < to.length - 1 &&
        from[common] === to[common]
      )
        common++;
      let relative =
        "../".repeat(from.length - common) + to.slice(common).join("/");
      if (!relative.startsWith("../")) relative = "./" + relative;
      if (/["'<>\\]/.test(relative)) continue;
      const suffix = ref.value.match(/[?#].*$/)?.[0] ?? "";
      const value = rewritten[path];
      rewritten[path] =
        value.slice(0, ref.start) +
        relative +
        suffix +
        value.slice(ref.start + ref.value.length);
    }
  }
  return rewritten;
}
