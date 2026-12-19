# Audit verze 1.3

- **Cena a dostupnost.** Starý přepínač uměl odeslat potenciálně účtovaný požadavek mimo OpenRouter bez známé ceny. Brána 1.3 v takové situaci vrací 403. Ruční placený OpenRouter je podmíněný správou účtu, příznakem na serveru a souhlasem v UI. Na konfiguraci s přístupem k lokální Ollamě závisí skutečná lokalita jejího modelu.
- **Tělo HTTP.** Předchozí délka závisela na hlavičce. Server dnes ukončí čtení po 800 000 bajtech a odmítne přesah i s nepravdivou hlavičkou. Neznámý typ odpovědi a ztracené ukončení SSE mají české chyby.
- **Obnova.** Nová žádost vypíše názvy uzavřených souborů a krátký začátek nedokončeného bloku. Uložený kód nesmaže opakovaná hlavička. Přerušená operace se nezačne přepisovat před dokončením a kontrolou.
- **Úpravy.** Opakovaná část dokumentu může mít místní kotvu výběru. Model sám nesmí rozhodnout o pozici. Při změně revize se přijetí zastaví. Při regresi v GitHub návrhu byl předán identifikátor objektu z diffu. Oprava používá skutečně přijatý objekt.
- **Izolace.** Kompilace řeší závislosti mimo iframe jen v předaných souborech. Rámec si ponechal neprůhledný původ a zákaz schopností hostitele. Prohlížečový test ověřil zákaz čtení rodičovského DOM. Sítě, systémové volání a libovolné npm balíčky nejsou součástí tohoto kompilátoru.
- **Úschova.** Lokální testy pokryly obnovu dat ve zcela novém profilu, simulovanou kvótu, konflikt dvou záložek a vadnou zálohu. Výsledný archiv zdrojů a Git neobsahují uživatelský profil nebo serverové klíče.
- **Zbývající hranice.** Procesové limity nechrání celý veřejný hosting. Ochrana metered API, životnost tokenů po restartu, ochrana proti zahlcení náhledu a operační přístup k profilu závisí na konfiguraci. Kontrola příloh a instrukcí snižuje rizika, která nelze eliminovat pouhým filtrem.

# Audit verze 1.2 Pro

## Spolehlivost a regresní nálezy

| Nález | Zásah a ověření |
|---|---|
| Původní přerušení kolem minuty | V 1.1 šlo u doloženého případu o finish_reason length a limit 8 192, nikoli o doložený časový limit portálu. Živý Ultra v 1.2 vrátil HTTP 200 po 539 ms, stop/stop po 176 008 ms, výstup 9 172 tokenů včetně 306 uvažování, 0 USD, tři bloky a konec @@DONE. |
| Chybné tělo odpovědi | JSON vyžaduje odpovídající typ, obsah a stav. Zpožděnou chybu uvnitř SSE kontroluje společný readJson. Neúplný proud zůstává k obnovení. Server používá 270 s pro vlastní generování, katalog má samostatných 15 s, deklarované maximum trasy je 300 s. Komentáře po 10 s nezaručují dostupnost vnějšího portálu. |
| Nesprávný cíl změny | Super VL jednou nedodržel id nebo revizi. Kontrola zabránila přepsání. Nyní se předávají znovu přímo u úkolu. Při opakování prošlo vytvoření i cílená změna souboru. Vyhodnocení zůstává přísné. |
| Přerušení a změna modelu | Do záznamu obnovy patří zvolený model i služba. Nabídka alternativy vynechává neúspěšný automatický výběr. Obnova ověřuje formát vnořených příloh a reference snímků. Volba modelu je oddělena podle projektů. |
| Změna po DEBUG | Přijetí opravy nyní vrací režim EDIT před uložením. Pokyn k uložení jde do přípravy změn pro GitHub. Auto Debug připraví po souhlasu nejvýše jeden dotaz. |
| Ztráta prvního kliknutí | Občas se otevřel prázdný rámec, případně kliknutí skončilo na vnějším iframe. Instrumentace ukázala funkční obsluhu, částku 45, součet 0 a událost click na rodičovském IFRAME. Při přímém otevření používáme aktuální zdroj a po load krátce chráníme vstup do dalšího vykreslení. Poté prošlo 32 opakování bez testovacích prodlev. |
| Neuložený vizuální koncept | Po změně se ukládá převod do Markdownu vedle původního textu. Při konfliktu se blokuje přepis. Test po obnovení zachoval původní text, koncept i nadpis H1. |
| Zavádějící ověření připojení | Veřejný katalog sám nepotvrzuje platnost přihlašovacího údaje. OpenRouter navíc kontroluje /api/v1/key a do klienta vrací jen počty. |
| Závislost exportu | Po aktualizaci image-size na 2.4.0 pro pptxgenjs proběhl export v Chromiu a npm audit v čisté instalaci hlásil 0 známých zranitelností. |

## Kontroly bezpečnosti

V sestavených klientských skriptech nebyly nalezeny hodnoty aktivního klíče a hesla. Historie Git obsahuje pouze šablonu .env.example. Bez relace chat i repozitáře odpověděly 401. Pro cizí Origin, ceny, validaci návrhů, ztrátu sítě, poškozené zálohy, kolize karet, nedostatek místa, sandbox, textový Markdown a omezení zápisu jsou regresní testy. Jde o výběr rizik, nikoli úplný penetrační audit. Záloha profilu je nešifrovaná. U API požadavků a předávání logů vždy zkontroluj citlivá data. Další limity popisují SECURITY.md a KNOWN_ISSUES.md.

## Dokumentace rozhraní

Odkazy použité při kontrole serverových adaptérů jsou [OpenRouter](https://openrouter.ai/docs/api-reference/overview), [Gemini](https://ai.google.dev/gemini-api/docs/openai), [Groq](https://console.groq.com/docs/openai), [Cerebras](https://inference-docs.cerebras.ai/api-reference/chat-completions), [NVIDIA](https://docs.api.nvidia.com/nim/reference/llm-apis), [Ollama](https://docs.ollama.com/openai), [OpenAI](https://platform.openai.com/docs/api-reference/chat/create), [Vercel](https://vercel.com/docs/rest-api/reference/endpoints/deployments/create-a-new-deployment) a [MediaWiki](https://www.mediawiki.org/wiki/API:Search). Pokrytí konkrétních účtů uvádí NIGHTLY_REPORT.md.

# Audit VibeDesk 1.1.0

Větev feature/christmas. Výchozí e7e3b52 již obsahoval kontrolu přenosu z 098e671, starší archiv 3a4f96d ji neměl. Do přehledu zahrnujeme také původní chybu HTML a regrese nalezené během úprav. Počítáme 15 zjištění, z toho 12 opravených a 3 otevřená. Nedostupná oprávnění a neověřené scénáře jsou evidované samostatně.

## Reprodukce

Pozorování z bezplatných volání přes server VibeDesku. Čas skriptu začíná před lokálním přihlášením. První sloupec času udává přijetí hlaviček chatu, druhý konec čtení. Všechny uvedené odpovědi měly HTTP 200 a cenu 0 USD. Počet tokenů uvažování je součástí výstupu.

| Volání | Hlavičky v ms | Konec v ms | Výstup | Uvažování | finish / native |
|---|---:|---:|---:|---:|---|
| Nemotron 3 Ultra, původní limit | 921 | 163363 | 8192 | 121 | length / length |
| Nemotron 3 Ultra, bloky | 682 | 117099 | 8622 | 180 | stop / stop |
| Nemotron 3.5 Super VL, finance | 750 | 56145 | 5072 | 3778 | stop / stop |
| Super VL, opravené zadání rozpočtu | 809 | 45730 | 3941 | 3664 | stop / stop |
| Super VL, kapitola | 856 | 4760 | 332 | 263 | stop / stop |

Původní běh skončil s 23 972 znaky neúplného JSON přesně na nastaveném limitu. Druhý vytvořil 27 612 znaků ve třech souborech. Zadání a formát se lišily, časy neslouží k porovnání rychlosti. Obecnou hranici 30, 60 nebo 120 s jsme na trase server–OpenRouter nepozorovali. Historická data konkrétního požadavku uživatele chybí. Nelze potvrdit ani vyloučit samostatný timeout vnějšího portálu.

Klient nemá minutový časovač a rušení ovládá AbortController. Server omezí katalog na 15 s, generování na 270 s, GitHub na 30 s pro jednotlivé volání. Deklarace maxDuration je 300 s. Po čekání na hlavičky modelu do 3 s může začít relay, který po 10 s posílá udržovací komentář. [DONE] uzavírá SSE, samotné uzavření TCP nestačí. Simulátor běžel 180 113 ms, klient naměřil 180 120 ms. Po potvrzení, zápisu a reloadu reagovalo tlačítko v iframe.

## Evidence oprav

| ID | Priorita | Problém a příčina | Změna a kontrola | Hranice |
|---|---|---|---|---|
| 01 | P0 | Starší karta mohla přepsat celý stav | Transakce kontroluje revizi. Dvě karty si nepřepsaly koncept | Ruční sloučení |
| 02 | P0 | Přerušení zanechalo neúplný kód bez možnosti navázat | Uložený koncept, oddělené dokončené bloky, nový požadavek a revize. Test přerušení a reloadu | Viz 13 |
| 03 | P1 | Stará cesta četla HTML brány jako JSON | Kontrola HTTP, typu, těla a SSE. Testy 200, 502, 504 i chybného MIME | Původní brána není identifikována |
| 04 | P1 | Pevný strop 8192 ukončil odpověď | Strop dle katalogu, odhadované rezervy a podpory parametrů, nejvýše 16384 při použití max_tokens. Živý výstup 8622 | Poskytovatel může omezit více |
| 05 | P1 | Obecná hláška pro různé konce streamu | Důvody, čas, tokeny, síť, zrušení a chyby. Ověřeno živým length, stop a simulacemi | Ne každý model uvádí native důvod |
| 06 | P1 | Nová dávka files skončila jako dokument | Opraven výběr typu, kontrola cest, duplicit a lokálních odkazů. Testy dvou a tří souborů | Bez kompilace JSX |
| 07 | P1 | Po selhání dotazu na stav hrozilo otevření editoru bez kontroly | Bez odpovědi status se UI neotevře. Kontrola kódu a HTTP 401 chráněných akcí | IndexedDB není šifrována |
| 08 | P1 | Jméno listu mohlo odkazovat na zděděné pole objektu | Odmítnutí kolizí a nebezpečných cest. Test __proto__ | Jen podporované cesty |
| 09 | P1 | Přístup modelu k localStorage zastavil skript v sandboxu | Dočasná mapa uvnitř rámce. Test živého výstupu a izolace cookies i dokumentu | Po restartu prázdná |
| 10 | P1 | Formulář nereagoval a stažení blobu bylo blokováno | Místní událost bez navigace, potvrzení exportu v rodiči. Ověřen příjem 2300 a export CSV a JSON | Bez přidání oprávnění |
| 11 | P2 | Stav uložení se zobrazil před dokončením transakce | Rozlišení zápisu, chyby a dokončení, upozornění při odchodu. Obnova projektu, simulace kvóty | Vynucený pád viz 13 |
| 12 | P3 | Přechod z desktopu na mobil překryl chat navigací | Reakce na změnu šířky. Opakovaná vizuální kontrola 390 × 844 ve dvou motivech | Chromium |
| 13 | P2 | Pád před posledním checkpointem | Ukládání první části, pak po 750 ms při přijetí a při ukončení | Zbývá odolný žurnál |
| 14 | P2 | GitHub omezuje výpis kvůli jediné stránce | Kontrola parametrů a mock API | Zbývá stránkování |
| 15 | P2 | Každá úprava klonuje celý pracovní prostor | Kontrola kódu, omezení vykreslování mimo obrazovku a odložený CodeMirror | Zbývají přírůstkové zápisy |

## Bezpečnost a výkon

Produkční build neobsahoval skutečné hodnoty tajemství v klientském JavaScriptu. Neautorizované chat a repos vrátily 401, test cizího Origin 403. npm audit --omit=dev vykázal 0 známých zranitelností. To nenahrazuje penetrační test. Zpracování příloh, kontextu, cen, oprávnění a omezení rámce popisuje SECURITY.md.

Jeden lokální reload s editorem naměřil loadEventEnd 100,2 ms a 1 721 740 bajtů dekódovaných JS zdrojů. Jde o teplý profil. Zátěžový test maximálních dat, měření studeného startu na telefonu a dlouhodobý profil paměti chybí. Zobrazení mimo obrazovku omezuje content-visibility, seznam zpráv zůstává v DOM.
