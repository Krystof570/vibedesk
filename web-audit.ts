// Statická kontrola webového výstupu. Čisté funkce bez závislostí; nálezy
// pouze informují a neblokují uložení ani schválení.
export type Finding = { path: string; detail: string };

const strip = (html: string) =>
  html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");

const attr = (tag: string, name: string) => {
  const match = new RegExp("\\s" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(tag);
  return match ? (match[1] ?? match[2] ?? match[3]) : undefined;
};

const resolve = (from: string, value: string) => {
  try {
    return decodeURIComponent(new URL(value, "https://x.invalid/" + from).pathname.slice(1)) || "index.html";
  } catch {
    return "";
  }
};

export function contrast(a: string, b: string) {
  const light = (hex: string) => {
    const full = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, "$&$&") : hex;
    return [1, 3, 5]
      .map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  };
  const [x, y] = [light(a), light(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

export function webAudit(files: Record<string, string>) {
  const found: Finding[] = [];
  const add = (path: string, detail: string) => {
    if (found.length < 40) found.push({ path, detail });
  };
  const pages = Object.keys(files).filter((path) => /\.html?$/i.test(path));
  if (!pages.length) return found;
  const code = Object.entries(files)
    .map(([path, text]) =>
      /\.[cm]?js$/i.test(path)
        ? text
        : /\.html?$/i.test(path)
          ? [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join("\n")
          : "",
    )
    .join("\n");
  const ids = new Map(
    pages.map((path) => [
      path,
      new Set([...strip(files[path]).matchAll(/\s(?:id|name)\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1])),
    ]),
  );
  const titles = new Map<string, string>();
  const sheets = new Map<string, string>();

  for (const path of pages) {
    const source = files[path];
    const html = strip(source);
    // Útržky bez dokumentu nemají vlastní metadata.
    if (/<html\b|<!doctype/i.test(source)) {
      if (!/<html\b[^>]*\slang\s*=/i.test(html)) add(path, "Chybí jazyk stránky (<html lang>).");
      if (!/<meta\b[^>]*name\s*=\s*["']?viewport/i.test(html))
        add(path, "Chybí meta viewport, mobilní rozložení nebude fungovat.");
      const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1].trim();
      if (!title) add(path, "Chybí titulek stránky.");
      else if (titles.has(title)) add(path, "Stejný titulek jako " + titles.get(title) + ".");
      else titles.set(title, path);
      if (!/<meta\b[^>]*name\s*=\s*["']?description/i.test(html)) add(path, "Chybí meta description.");
      const headings = html.match(/<h1\b/gi)?.length ?? 0;
      if (headings !== 1) add(path, "Počet nadpisů H1 je " + headings + ", má být jeden.");
    }
    sheets.set(
      path,
      [...html.matchAll(/<link\b[^>]*>/gi)]
        .map(([tag]) => attr(tag, "href"))
        .filter((href): href is string => !!href && /\.css(\?|$)/i.test(href))
        .map((href) => resolve(path, href))
        .sort()
        .join(", "),
    );
    for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
      const href = attr(tag, "href")?.trim();
      if (href === undefined) continue;
      if (href === "" || href === "#" || /^javascript:/i.test(href)) {
        if (!/\s(id|class|data-[\w-]+|onclick)\s*=/i.test(tag)) add(path, "Odkaz nikam nevede (href=\"" + href + "\").");
      } else if (href.includes("#") && !/^[a-z][a-z0-9+.-]*:|^\/\//i.test(href)) {
        const [file, fragment] = href.split("#");
        const target = file ? resolve(path, file) : path;
        const known = ids.get(target);
        if (fragment && known && !known.has(fragment) && !code.includes(fragment))
          add(path, "Odkaz míří na chybějící kotvu " + href.slice(0, 80) + ".");
      }
    }
    for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
      if (!/\salt(\s*=|\s|\/|>)/i.test(tag)) add(path, "Obrázek bez alt.");
      if (/^(https?:)?\/\//i.test(attr(tag, "src") ?? ""))
        add(path, "Externí obrázek se v náhledu nenačte.");
    }
    // Tlačítko mimo formulář potřebuje něco, čím ho skript může najít.
    const outside = html.replace(/<form\b[\s\S]*?<\/form>/gi, "");
    for (const [tag] of outside.matchAll(/<button\b[^>]*>/gi))
      if (!/\s(id|class|name|data-[\w-]+|on\w+|form|type|popovertarget|commandfor|aria-controls)\s*=|\sdisabled\b/i.test(tag) &&
        !/["'`]button\b|closest\(\s*["'`][^"'`]*button|tagName|TagName\(\s*["'`]button/i.test(code))
        add(path, "Tlačítko bez obsluhy: " + tag.slice(0, 80));
    for (const [form] of html.matchAll(/<form\b[\s\S]*?<\/form>/gi))
      if (!/<button\b|type\s*=\s*["']?(submit|image)/i.test(form)) add(path, "Formulář nelze odeslat (chybí tlačítko).");
  }

  if (pages.length > 1 && new Set(sheets.values()).size > 1)
    add("index.html", "Stránky nepoužívají stejné styly: " +
      [...sheets].map(([page, list]) => page + " → " + (list || "žádné")).join("; ").slice(0, 200));

  const all = Object.values(files).join("\n");
  if (/lorem ipsum/i.test(all)) add(pages[0], "Zůstal výplňový text lorem ipsum.");
  for (const [path, text] of Object.entries(files)) {
    if (/\b(alert|confirm|prompt)\s*\(/.test(/\.js$/i.test(path) ? text : ""))
      add(path, "Dialogy alert/confirm/prompt v náhledu nefungují.");
    if (/(@import\s+(url\()?["']?|url\(\s*["']?)(https?:)?\/\//i.test(text))
      add(path, "Externí styl, písmo nebo obrázek se nenačte.");
  }
  if (/(rezervace|objednávka|platba|zpráva|poptávka)\s+(byla\s+|je\s+)?(úspěšně\s+)?(odeslán|potvrzen|přijat|zaplacen|proběhl)/i.test(all) &&
    !/fetch\(|XMLHttpRequest/.test(code) &&
    !/ukázk|demonstra|simulac|neodesíl|nebyl[ao]? odeslán/i.test(all))
    add(pages[0], "Web hlásí odeslání nebo platbu, ale nemá backend ani upozornění na ukázku.");

  // Kontrast dvojic z dohodnutých tokenů (web-design.ts).
  for (const [path, text] of Object.entries(files)) {
    const root = /:root\s*\{([^}]*)\}/.exec(text)?.[1];
    if (!root) continue;
    const color = (name: string) =>
      new RegExp(name + "\\s*:\\s*(#(?:[0-9a-f]{6}|[0-9a-f]{3}))\\s*(?:;|$)", "i").exec(root)?.[1];
    for (const [ink, back] of [["--ink", "--bg"], ["--muted", "--bg"], ["--ink", "--surface"], ["--muted", "--surface"], ["--accent-ink", "--accent"]]) {
      const a = color(ink), b = color(back);
      if (a && b && contrast(a, b) < 4.5)
        add(path, "Nízký kontrast " + ink + " na " + back + " (" + contrast(a, b).toFixed(1) + ":1).");
    }
  }

  // Překlady přes data-lang-*: navigace, nadpisy, popisky a tlačítka musí mít obě verze.
  if (/\sdata-lang-en\s*=/i.test(all))
    for (const path of pages) {
      const missing = [...strip(files[path]).matchAll(/<(a|h1|h2|h3|label|button)\b([^>]*)>([^<]*\p{L}{3}[^<]*)<\/\1>/giu)]
        .filter(([, , attributes]) => !/data-(lang-|i18n)/i.test(attributes))
        .map(([, , , text]) => text.trim());
      if (missing.length) add(path, "Texty bez překladu (" + missing.length + "): " + missing.slice(0, 4).join(", ").slice(0, 120));
    }

  // Překlady: každý klíč data-i18n musí být v každém slovníku.
  const languages = new Set([...code.matchAll(/(?:^|[{,;])\s*["']?(cs|sk|en|de|pl|fr|es|it|uk)["']?\s*:\s*\{/gm)].map((m) => m[1]));
  if (languages.size > 1) {
    const keys = new Set([...all.matchAll(/data-i18n\s*=\s*["']([\w.-]+)["']/g)].map((m) => m[1]));
    const missing = [...keys].filter((key) => {
      const name = key.replace(/[.]/g, "\\.");
      const count = code.match(new RegExp("(?:^|[{,])\\s*([\"']" + name + "[\"']|" + name + ")\\s*:", "gm"))?.length ?? 0;
      return count > 0 && count < languages.size || count === 0 && !key.includes(".");
    });
    if (missing.length) add(pages[0], "Chybí překlady klíčů: " + missing.slice(0, 8).join(", ") + ".");
  }
  return found;
}
