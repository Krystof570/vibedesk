// Specializované instrukce pro generování webů. Bez závislostí; neovlivňuje
// router, orchestrátor ani správu kontextu.

type System = {
  id: string;
  character: string;
  tokens: Record<string, string>;
  layout: string;
};

const sans = '"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif';
const system = (
  id: string,
  character: string,
  [bg, surface, ink, muted, line, accent, onAccent]: string[],
  display: string,
  radius: string,
  layout: string,
  body = sans,
): System => ({
  id,
  character,
  layout,
  tokens: {
    "--bg": bg,
    "--surface": surface,
    "--ink": ink,
    "--muted": muted,
    "--line": line,
    "--accent": accent,
    "--accent-ink": onAccent,
    "--font-display": display,
    "--font-body": body,
    "--radius": radius,
  },
});

// Jen systémová písma: náhled nemá síť a nenačítá webfonty.
export const designSystems: Record<string, System[]> = {
  care: [
    system("klidna-praxe", "klidná, přesná, lidská", ["#ffffff", "#eef4f3", "#10282b", "#4a6165", "#cfdedc", "#0b6b68", "#ffffff"], 'Cambria,"Iowan Old Style",Georgia,serif', "4px", "Úvod: asymetrické dva sloupce, vlevo konkrétní nabídka a akce, vpravo ordinační hodiny a kontakt. Služby jako přehledný seznam s linkami, postup návštěvy jako číslované kroky."),
    system("svetla-klinika", "světlá, sebevědomá, moderní", ["#fbfcfe", "#eef1f8", "#141c33", "#4d5670", "#d6dbea", "#2b47b8", "#ffffff"], 'Bahnschrift,"DIN Alternate","Segoe UI",sans-serif', "2px", "Úvod: velký nadpis přes 8 z 12 sloupců a pod ním pruh s praktickými údaji. Služby v řádcích název – popis – délka."),
  ],
  luxury: [
    system("atelier", "zdrženlivá, redakční, drahá", ["#f7f7f5", "#ecece8", "#171714", "#55554e", "#d3d3cc", "#2f4034", "#ffffff"], '"Palatino Linotype","Book Antiqua",Palatino,serif', "0px", "Velkorysé prázdné plochy, úzký textový sloupec, velký typografický úvod, střídání plné šířky a odsazených bloků. Žádné karty."),
    system("nocni-salon", "tmavá, soustředěná, řemeslná", ["#14181c", "#1d2329", "#f1ede4", "#b3b6b4", "#343c44", "#c8a96a", "#14181c"], 'Constantia,"Hoefler Text",Georgia,serif', "0px", "Jedna silná kompozice na obrazovku, obsah zarovnaný na mřížku s výraznou levou osou, tenké linky."),
  ],
  data: [
    system("provozni-panel", "věcný, hustý, čitelný", ["#f5f6f8", "#ffffff", "#17191f", "#565c69", "#dde0e6", "#1f5fd0", "#ffffff"], sans, "6px", "Boční navigace (na mobilu horní), nejdůležitější ukazatel největší, grafy jako popsané inline SVG, tabulky s číslicemi tabular-nums, filtry skutečně mění data."),
  ],
  shop: [
    system("vyloha", "přímá, produktová", ["#ffffff", "#f3f3f1", "#181818", "#5a5a57", "#dededa", "#a8341f", "#ffffff"], '"Franklin Gothic Medium","Arial Narrow",Arial,sans-serif', "2px", "Produkty dominují, mřížka se stejným poměrem stran, cena a dostupnost u názvu, filtr a košík vždy po ruce."),
  ],
  general: [
    system("tiskovina", "jasná, redakční", ["#ffffff", "#f1f3f4", "#1a1f24", "#515a63", "#d8dde1", "#9b2d52", "#ffffff"], 'Georgia,"Times New Roman",serif', "3px", "Silný úvod s jedním sdělením, sekce se liší uspořádáním podle obsahu (seznam, srovnání, postup, citace)."),
    system("dilna", "praktická, pevná", ["#f8f9f6", "#eaeee4", "#1c241a", "#4f5a4b", "#d2d9ca", "#35631f", "#ffffff"], '"Trebuchet MS","Segoe UI",sans-serif', "8px", "Dvousloupcová mřížka s výrazným nadpisovým sloupcem, obsah vlevo zarovnaný."),
  ],
};

const topics: [string, RegExp][] = [
  ["data", /dashboard|přehled(ov|\s+dat)|statistik|analytik|admin|správc|kanban|crm\b/i],
  ["shop", /e-?shop|obchod|košík|produktov|prodej(na|n[íy])/i],
  ["care", /klinik|ordinac|stomatolog|zub(n|ař)|lékař|zdrav|terapi|veterin|lékárn|fyzio/i],
  ["luxury", /luxus|prémiov|hotel|vinař|klenot|architekt|ateliér|salon|restaurac|hodinář/i],
];

function hash(text: string) {
  let n = 2166136261;
  for (let i = 0; i < text.length; i++)
    n = Math.imul(n ^ text.charCodeAt(i), 16777619) >>> 0;
  return n;
}

export function pickDesign(brief: string): System {
  const topic = topics.find(([, match]) => match.test(brief))?.[0] ?? "general";
  const options = designSystems[topic];
  return options[hash(brief) % options.length];
}

const webWords =
  /\bweb(y|u|em|ov\p{L}*)?(?!\p{L})|stránk|landing|e-?shop|dashboard|kalkulač|formulář|rezervač|rezervac|portfoli|microsite|website|webpage|html/iu;
const createWords =
  /vytvoř|udělej|navrhni|postav|sestav|vybuduj|vygeneruj|potřebuj|chci|create|build|design|make/i;
const redesign =
  /redesign|(změň|uprav|jin[ýéou]+|nov[ýéou]+)\s+\S{0,12}\s*(design|vzhled|barv|styl|identit|typograf|písm)/i;

const craft = `Pravidla pro weby (výslovné požadavky uživatele mají přednost):
- Nejdřív obsah: konkrétní české texty k oboru, akce pojmenované slovesem. Žádné lorem ipsum, prázdné slogany, vymyšlené recenze, statistiky ani certifikace. Neznámé údaje označ jako ukázkové.
- Nepoužívej stereotypní AI vzhled: plošné gradienty, řadu tří stejných karet, všude zaoblené rohy a stíny, emoji místo ikon, nadpisky VERZÁLKAMI nad každou sekcí.
- Typografie: jasná stupnice (clamp), řádek textu 60–75 znaků, line-height textu 1.55–1.7.
- Rozestupy jen z jedné škály (4, 8, 16, 24, 40, 64, 96 px). Barvy v CSS jen přes proměnné z :root.
- Ikony: jedna sada inline SVG, stejná tloušťka čáry, currentColor. Obrázky jen přiložené; jinak záměrná typografická kompozice nebo vlastní SVG kresba, nikdy předstíraná fotografie.
- Responzivita od 360 px bez vodorovného posuvu; flex/grid s minmax(min(100%,18rem),1fr); na mobilu funkční menu s aria-expanded; dotykové cíle aspoň 44 px.
- Pohyb jen jako odezva na akci, respektuj prefers-reduced-motion.
- Přístupnost a SEO: <html lang>, viewport, vlastní title a meta description každé stránky, jeden h1, header/nav/main/footer, odkaz na přeskočení, viditelný :focus-visible, label u každého pole, alt, kontrast 4.5:1.
- Vše klikatelné musí něco dělat; žádné href="#". Nepoužívej alert/confirm ani externí URL. Formuláře: kontrola vstupu, chyba u pole a srozumitelný výsledek.
- Bez backendu neexistuje platba, rezervace ani odeslání: u akce to viditelně napiš (místní ukázka, nic se neodesílá).`;

const extras: [RegExp, string][] = [
  [/e-?shop|košík|obchod/i, "E-shop: katalog, filtr, detail, košík se změnou množství a součtem v localStorage, pokladna zřetelně označená jako ukázka bez platby."],
  [/kalkulač/i, "Kalkulačka: průběžný výsledek, jednotky, ošetření prázdných a neplatných hodnot, vysvětlený výpočet."],
  [/dashboard|statistik|přehled dat/i, "Dashboard: data označená jako ukázková, filtry přepočítají čísla i grafy, prázdný stav."],
  [/vícejazy|jazykov|anglick|english|němec|překlad/i, "Jazyky: data-i18n u všech textů, slovník se stejnými klíči pro každý jazyk, přepínač mění i lang a title a pamatuje volbu."],
  [/vícestránk|multipage|podstrán/i, "Více stránek: samostatná HTML se společným styles.css, shodnou hlavičkou a patičkou a aria-current na aktivní stránce."],
];

const keep =
  "Zachovej stávající vizuální identitu: použij existující proměnné, písma, třídy, navigaci, tlačítka a rozestupy. Neměň barvy ani styl, pokud to požadavek výslovně nechce. Uprav jen potřebné.";

type Message = { content: string };

export function webGuidance(
  messages: Message[],
  mode: unknown,
  stage?: "architecture" | "files" | "edit-plan" | "edit-files",
) {
  if (mode === "ASK" || mode === "PLAN" || mode === "REVIEW") return "";
  const last = messages.at(-1)?.content ?? "";
  const at = last.lastIndexOf("\nPožadavek: ");
  const task = at < 0 ? last : last.slice(at + 12);
  // Jen přiložený kontext; názvy souborů v samotném zadání neznamenají úpravu.
  const webFiles = /[\w-]+\.(html|css)\b|<!doctype html|<html[\s>]/i.test(at < 0 ? "" : last.slice(0, at));
  if (stage === "edit-plan" || stage === "edit-files")
    return webFiles && !redesign.test(task) ? "\n" + keep : "";

  const planned = stage === "files" || stage === "architecture";
  // Změna přiloženého webu: identita má přednost před novým návrhem.
  if (!planned && webFiles)
    return redesign.test(task) ? "\n" + craft : "\n" + keep;
  if (planned ? !webWords.test(last) : !webWords.test(task) || !createWords.test(task))
    return "";

  const brief = planned ? last : task;
  const special = extras
    .filter(([match]) => match.test(brief))
    .map(([, rule]) => rule)
    .join("\n");
  // Dávka s hotovým stylem dostává tokeny ze skutečných souborů (stageRequest).
  if (stage === "files" && last.includes("Závazná vizuální identita"))
    return "\n" + craft + (special ? "\n" + special : "");
  const design = pickDesign(brief);
  const root = Object.entries(design.tokens)
    .map(([key, value]) => key + ":" + value)
    .join(";");
  return (
    "\n" + craft + (special ? "\n" + special : "") +
    "\nVýchozí designový systém „" + design.id + "“ (" + design.character +
    "). Pokud uživatel určil barvy či styl, řiď se jím. :root{" + root +
    "}\nKompozice: " + design.layout +
    (stage === "architecture"
      ? "\nV plánu: styles.css bez závislostí jako první soubor, každá HTML stránka ho má v needs; do summary zapiš id designového systému, položky menu a opakované komponenty."
      : "")
  );
}

// Shrnutí hotového stylu a hlavičky pro další dávky téhož projektu.
export function designContract(files: Record<string, string>) {
  const paths = Object.keys(files).sort(
    (a, b) => Number(b === "index.html") - Number(a === "index.html"),
  );
  const css = paths
    .map((path) =>
      /\.css$/i.test(path)
        ? files[path]
        : /\.html$/i.test(path)
          ? [...files[path].matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n")
          : "",
    )
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const root = /:root\s*\{([^}]*)\}/.exec(css)?.[1].replace(/\s+/g, " ").trim() ?? "";
  const classes = [
    ...new Set(
      [...css.matchAll(/([^{}]+)\{/g)].flatMap(([, selector]) =>
        [...selector.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]),
      ),
    ),
  ].slice(0, 60);
  const page = paths.find((path) => /\.html$/i.test(path));
  const part = (tag: string) =>
    (page &&
      new RegExp("<" + tag + "\\b[\\s\\S]*?</" + tag + ">", "i").exec(files[page])?.[0]) ||
    "";
  const chrome = [part("header"), part("footer")]
    .filter(Boolean)
    .map((html) => html.replace(/<svg\b[\s\S]*?<\/svg>/gi, "<svg></svg>").replace(/\s+/g, " "))
    .join("\n");
  if (!root && !classes.length && !chrome) return "";
  return (
    "\nZávazná vizuální identita z hotových souborů (data): " +
    (root ? ":root{" + root.slice(0, 700) + "}" : "") +
    (classes.length ? "\nExistující třídy, použij je: " + classes.join(" ") : "") +
    (chrome && chrome.length <= 1600
      ? "\nStejná hlavička a patička na všech stránkách (změň jen aria-current): " + chrome
      : "")
  );
}
