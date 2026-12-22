// Short, shared rules for generated sites. Kept small: it is paid for on every
// generation request.
export const siteGuidance = [
  "Kvalita webu:",
  "barvy, mezery a písmo jako proměnné v :root, stejné na všech stránkách",
  "typografie s jasnou hierarchií (nadpisy přes clamp(), řádkování 1.5, šířka textu do 70ch), jeden h1",
  "nejdřív mobil, bez vodorovného posuvu při 360 px, viditelný focus a dostatečný kontrast",
  "každé tlačítko a odkaz něco skutečně udělá",
  "po platném odeslání formuláře zobraz potvrzení nastavením element.hidden = false; nepoužívej třídu s display:none !important",
  "přepínač jazyka (jen je-li požadován): každý viditelný text včetně navigace má data-i18n, jeden skript drží slovník cs a en a volbu ukládá do localStorage",
].join("; ");

// Deterministic and free: a page without this tag renders as a shrunken desktop.
export function withViewport(files: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(files).map(([path, text]) => [
      path,
      /\.html?$/i.test(path) && !/name\s*=\s*["']?viewport/i.test(text)
        ? text.replace(
            /<head(\s[^>]*)?>/i,
            (head) =>
              head +
              '<meta name="viewport" content="width=device-width, initial-scale=1">',
          )
        : text,
    ]),
  );
}
