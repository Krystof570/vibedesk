import { javascript } from "@codemirror/lang-javascript";
import { css } from "@codemirror/lang-css";
import { buildIndex, missingExports, resolveReference } from "../project-index";
import type { WebAssets } from "../web-assets";
export function problems(files: Record<string, string>, assets?: WebAssets) {
  const issues: { path: string; detail: string }[] = [];
  const index = buildIndex(files);
  function syntax(path: string, text: string, firstLine = 1) {
    if (text.length < 200000) {
      const lang = path.endsWith(".css")
        ? css()
        : javascript({
            jsx: /x$/.test(path),
            typescript: /\.tsx?$/.test(path),
          });
      lang.language.parser.parse(text).iterate({
        enter(n) {
          if (n.type.isError && issues.length < 50)
            issues.push({
              path,
              detail:
                "Chyba syntaxe · řádek " +
                (firstLine + text.slice(0, n.from).split("\n").length - 1),
            });
        },
      });
    }
  }
  for (const [path, text] of Object.entries(files)) {
    if (/\.(css|js|ts|jsx|tsx)$/.test(path)) syntax(path, text);
    if (/\.html?$/i.test(path)) {
      const used = new Set<string>();
      // Inspect attributes of start tags, excluding literal tags in code and comments.
      const markup = text.replace(
        /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,
        "",
      );
      for (const tag of markup.matchAll(/<[a-z][\w:-]*\s+[^>]*>/gi)) {
        const match = /\sid\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i.exec(
          tag[0],
        );
        const id = match && (match[1] ?? match[2] ?? match[3]);
        if (!id) continue;
        if (used.has(id))
          issues.push({
            path,
            detail: "Duplicitní HTML id " + id.slice(0, 100),
          });
        used.add(id);
      }
    }
    if (path.endsWith(".html")) {
      const links = index.entries.get(path)?.references ?? [];
      for (const { value, navigation } of links) {
        if (navigation && !resolveReference(files, path, value))
          issues.push({
            path,
            detail: "Chybí stránka odkazu " + value.slice(0, 200),
          });
      }
    }
    if (path.endsWith(".html"))
      for (const match of text.matchAll(
        /<script\b([^>]*)>([^]*?)<\/script>/gi,
      )) {
        const type = /\btype\s*=\s*["']?([^\s"'>]+)/i
          .exec(match[1])?.[1]
          .toLowerCase();
        if (
          /\bsrc\s*=/i.test(match[1]) ||
          (type &&
            !["module", "text/javascript", "application/javascript"].includes(
              type,
            ))
        )
          continue;
        syntax(
          path,
          match[2],
          text.slice(0, match.index + match[0].indexOf(">") + 1).split("\n")
            .length,
        );
      }
    if (!/\.(html|js|jsx|ts|tsx)$/.test(path)) continue;
    for (const m of text.matchAll(
      /(?:<(?:script|link|img)\b[^>]*?\b(?:src|href)\s*=|\b(?:import|from)\s*)\s*["']([^"']+)["']/gi,
    )) {
      const url = m[1];
      if (/^(?:data:|#)/.test(url)) continue;
      if (
        !path.endsWith(".html") &&
        /^(?:react(?:-dom)?(?:\/(?:jsx-runtime|client))?)$/.test(url)
      )
        continue;
      const target = new URL(path, "https://preview.invalid/");
      try {
        const ref = new URL(url, target);
        const image = assets && (/^<img\b/i.test(m[0]) || !path.endsWith(".html")) &&
          resolveReference(assets, path, url);
        if (ref.origin !== target.origin || (!image && !resolveReference(files, path, url)))
          issues.push({
            path,
            detail: "Chybí nebo je blokován zdroj " + url.slice(0, 200),
          });
      } catch {
        issues.push({ path, detail: "Neplatná cesta" });
      }
    }
  }
  issues.push(...siteContracts(files));
  return [...issues, ...missingExports(index)].slice(0, 50);
}
// Cross-file mistakes seen in generated multi-page sites: a script that looks
// for data attributes no page declares, and a `hidden` attribute that CSS
// enforces but no script ever removes.
function siteContracts(files: Record<string, string>) {
  const found: { path: string; detail: string }[] = [];
  const pages = Object.entries(files).filter(([path]) =>
    /\.html?$/i.test(path),
  );
  const scripts = Object.entries(files).filter(([path]) =>
    /\.(m?js|jsx|ts|tsx)$/.test(path),
  );
  // While a batched build still has unwritten pages nothing can be concluded.
  if (
    !pages.length ||
    !scripts.length ||
    pages.some(([, text]) => !text.trim())
  )
    return found;
  const markup = pages.map(([, text]) => text).join("\n");
  const declared = (name: string) =>
    new RegExp("\\s" + name + "(?=[\\s=>/])", "i").test(markup);
  for (const [path, text] of scripts) {
    const wanted = new Set<string>();
    for (const m of text.matchAll(/\[(data-[a-z][\w-]*)[\]=~|^$*]/gi))
      wanted.add(m[1].toLowerCase());
    for (const m of text.matchAll(
      /(?:getAttribute|hasAttribute)\(\s*["'](data-[a-z][\w-]*)["']\s*\)/gi,
    ))
      wanted.add(m[1].toLowerCase());
    for (const m of text.matchAll(/\.dataset\.([a-z]\w*)/gi))
      wanted.add(
        "data-" + m[1].replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()),
      );
    const translation = [...wanted].filter(
      (name) => /^data-(?:i18n|lang|en$|cs$)/.test(name) && declared(name),
    );
    if (translation.length) {
      const file = path.split("/").at(-1)!;
      const bare = pages
        .filter(
          ([, html]) =>
            html.includes(file) &&
            /<nav\b/i.test(html) &&
            !translation.some((name) =>
              new RegExp("\\s" + name + "(?=[\\s=>/])", "i").test(html),
            ),
        )
        .map(([page]) => page);
      if (bare.length)
        found.push({
          path,
          detail:
            "Přepínač jazyka nemá co přeložit na " +
            bare.length +
            " stránkách: " +
            bare.slice(0, 4).join(", "),
        });
    }
    for (const name of wanted)
      if (!declared(name))
        found.push({
          path,
          detail:
            "Skript očekává atribut " + name + ", který žádná stránka nemá",
        });
  }
  const hiddenUsed = pages.some(([, text]) =>
    /<[a-z][^>]*\shidden(?=[\s=>/])/i.test(
      text.replace(/<!--[\s\S]*?-->/g, ""),
    ),
  );
  const forced = Object.entries(files).some(
    ([path, text]) =>
      path.endsWith(".css") && /\[hidden\][^{]*\{[^}]*!important/i.test(text),
  );
  const touched = scripts.some(([, text]) =>
    /\.hidden\b|["']hidden["']/.test(text),
  );
  if (hiddenUsed && forced && !touched)
    found.push({
      path: pages[0][0],
      detail:
        "Prvek má atribut hidden, který styl vynucuje a žádný skript ho neodebírá",
    });
  found.push(...stuckClasses(files, markup, scripts));
  return found;
}
// An element hidden by a forced utility class stays invisible when its script
// only adds another class, e.g. "visible" next to "hidden !important".
function stuckClasses(
  files: Record<string, string>,
  markup: string,
  scripts: [string, string][],
) {
  const found: { path: string; detail: string }[] = [];
  const hiding = Object.entries(files)
    .filter(([path]) => path.endsWith(".css"))
    .flatMap(([, css]) => [
      ...css.matchAll(
        /(?:^|[}\s,])\.([\w-]+)\s*\{[^}]*display\s*:\s*none\s*!important/gi,
      ),
    ])
    .map((match) => match[1]);
  for (const name of new Set(hiding))
    for (const [tag] of markup.matchAll(/<[a-z][^>]*>/gi)) {
      const classes = /\sclass\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1];
      const id = /\sid\s*=\s*["']([\w-]+)["']/i.exec(tag)?.[1];
      if (!id || !classes?.split(/\s+/).includes(name)) continue;
      for (const [path, text] of scripts) {
        const uses = new RegExp("[\"'`#]" + id + "[\"'`]").test(text);
        const bound = new RegExp(
          "([\\w$]+)\\s*=\\s*document\\.\\w+\\(\\s*[\"'`]#?" + id + "[\"'`]",
        ).exec(text)?.[1];
        const removes =
          new RegExp(
            "(?:remove|toggle|replace)\\([^)]*[\"'`]" + name + "[\"'`]",
          ).test(text) ||
          (!!bound && text.includes(bound + ".className"));
        if (uses && !removes && /classList\.add\(/.test(text))
          found.push({
            path,
            detail:
              "Prvek #" +
              id +
              " zůstane skrytý, protože skript neodebírá třídu " +
              name,
          });
      }
    }
  return found;
}
export async function pretty(path: string, text: string) {
  const { format } = await import("prettier/standalone");
  const parser = path.endsWith(".html")
    ? "html"
    : path.endsWith(".css")
      ? "css"
      : /\.tsx?$/.test(path)
        ? "babel-ts"
        : /\.jsx?$/.test(path)
          ? "babel"
          : path.endsWith(".json")
            ? "json"
            : null;
  if (!parser) throw Error("Nepodporovaný formát.");
  return format(text, {
    parser,
    plugins: await Promise.all([
      import("prettier/plugins/html"),
      import("prettier/plugins/babel"),
      import("prettier/plugins/estree"),
      import("prettier/plugins/postcss"),
    ]),
  });
}
