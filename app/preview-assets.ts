import { html } from "@codemirror/lang-html";
import { resolveReference } from "../project-index";
import { rasterUrl, type WebAssets } from "../web-assets";

const parser = html().language.parser;

export function previewAssets(assets: WebAssets) {
  // A stylesheet or page may reference the same large photo many times.
  let room = 12_000_000;
  function image(from: string, value: string) {
    const path = resolveReference(assets, from, value);
    const url = path && rasterUrl(path, assets);
    if (!url || url.length > room) return;
    room -= url.length;
    return url;
  }
  function css(source: string, path: string) {
    return source.replace(
      /\/\*[\s\S]*?\*\/|\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^"'()\s]+))\s*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gi,
      (match, double, single, bare) => {
        const value = double ?? single ?? bare;
        const url = value && image(path, value);
        return url ? `url("${url}")` : match;
      },
    );
  }
  function markup(source: string, path: string) {
    const updates: { from: number; to: number; value: string }[] = [];
    parser.parse(source).iterate({
      enter(ref) {
        if (ref.name === "StyleText") {
          const value = css(source.slice(ref.from, ref.to), path);
          updates.push({ from: ref.from, to: ref.to, value });
          return false;
        }
        if (ref.name !== "OpenTag" && ref.name !== "SelfClosingTag") return;
        const tag = ref.node.getChild("TagName");
        const img =
          tag && source.slice(tag.from, tag.to).toLowerCase() === "img";
        for (const attr of ref.node.getChildren("Attribute")) {
          const name = attr.getChild("AttributeName");
          const value =
            attr.getChild("AttributeValue") ??
            attr.getChild("UnquotedAttributeValue");
          if (!name || !value) continue;
          const key = source.slice(name.from, name.to).toLowerCase();
          const raw = source.slice(value.from, value.to);
          const quote = /^["']/.test(raw);
          const content = quote ? raw.slice(1, -1) : raw;
          if (img && key === "src") {
            const url = image(path, content);
            if (url)
              updates.push({
                from: value.from,
                to: value.to,
                value: JSON.stringify(url),
              });
          } else if (key === "style" && quote) {
            const embedded = css(content, path);
            if (embedded !== content) {
              // Preserve nesting of the HTML attribute and its CSS strings.
              const escaped =
                raw[0] === '"' ? embedded.replaceAll('"', "&quot;") : embedded;
              updates.push({
                from: value.from + 1,
                to: value.to - 1,
                value: escaped,
              });
            }
          }
        }
      },
    });
    let cursor = 0;
    const output: string[] = [];
    for (const { from, to, value } of updates) {
      output.push(source.slice(cursor, from), value);
      cursor = to;
    }
    output.push(source.slice(cursor));
    return output.join("");
  }
  return { css, markup };
}
