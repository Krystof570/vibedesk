import { javascript } from "@codemirror/lang-javascript";
import { css } from "@codemirror/lang-css";
export function problems(files: Record<string, string>) {
  const issues: { path: string; detail: string }[] = [];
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
      const target = new URL(path, "https://preview.invalid/");
      try {
        const ref = new URL(url, target);
        if (
          ref.origin !== target.origin ||
          !Object.hasOwn(files, decodeURIComponent(ref.pathname.slice(1)))
        )
          issues.push({
            path,
            detail: "Chybí nebo je blokován zdroj " + url.slice(0, 200),
          });
      } catch {
        issues.push({ path, detail: "Neplatná cesta" });
      }
    }
  }
  return issues.slice(0, 50);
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
