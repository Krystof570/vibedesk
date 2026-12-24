// Short, shared rules for generated sites. Kept small: it is paid for on every
// generation request.
export const siteGuidance = [
  "Nejdřív si sestav krátký seznam funkcí a ověř každou proti výsledku. Prioritu mají úplné interakce před dekorací.",
  "Pro každou interní kotvu vytvoř odpovídající id. Zapoj každé tlačítko do skutečné obsluhy.",
  "Validuj označená pole ve formuláři. Po místním odeslání ukaž viditelný stav v aria-live. Nepoužívej prompt ani alert a nikam neodesílej údaje.",
  "Při filtrování neměň původní data. Ukládej celou kolekci po přidání, úpravě a smazání. Vykresluj uživatelské hodnoty přes textContent.",
  "Sdílej barvy a mezery v :root. Jeden h1, čitelný kontrast, viditelný focus, mobil od 360 px bez vodorovného posuvu.",
  "Při požadavku na dva jazyky přelož i navigaci, popisky, chyby a potvrzení.",
].join(" ");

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
