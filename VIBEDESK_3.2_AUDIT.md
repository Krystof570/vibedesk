# VibeDesk 3.2 · audit před předáním

Kandidát `3.2.0-rc.1` je na větvi `release/v3.2-final-polish` založené z `4e4eed6`. Změny aplikace jsou v `c2d48de`. Při ověřování jsem použil samostatné produkční buildy 3.1 a 3.2, Chromium a čisté testovací profily.

## Nálezy a opravy

| Závažnost | Nález | Oprava a kontrola |
|---|---|---|
| Vysoká | Obnova zálohy se stejnými ID mohla nechat v editoru aktivní krok Znovu z předchozího obsahu. | Po obnově se znovu vytvoří stav editoru a zruší se staré požadavky. Test obnoví původní dokument, ověří vypnuté Znovu a po reloadu znovu načte text zálohy. |
| Vysoká | Nedostupné stavové API při prvním spuštění blokovalo i práci s místními dokumenty. | Na localhostu se při výpadku otevře místní režim se zprávou a možností obnovit připojení. Test ukládá dokument při odpojeném API a ověřuje jej po reloadu. |
| Střední | Zpožděný katalog mohl přepsat modely jiného poskytovatele. Rychlá opakování kontroly připojení mohla poslat další požadavek a výsledky souběžných kontrol se mohly přepsat. | Při změně poskytovatele se starý katalog zruší. Kontrola připojení má zámek pro konkrétní službu a oddělené výsledky. Test vynucuje opačné pořadí odpovědí katalogu. |
| Střední | Přenos AI bez dalších dat mohl zůstat otevřený. Obálka SSE s polem místo objektu se mohla přeskočit. | Časový limit inicializace a nečinnosti je 45 s. Průběžné pakety limit nečinnosti obnovují. Neplatná obálka vede k obnovitelné odpovědi. Test pokrývá visící čtení, uvolnění čtečky a zachování částečného výsledku po reloadu. |
| Střední | Tabulka zobrazovala identifikátor `00125` jako `125`. Export mohl zahodit úvodní nuly a import mohl odmítnout platný sešit kvůli kolizi náhradního názvu listu. | Běžné buňky zobrazují původní text, výsledek vzorce se počítá. XLSX ponechá textové identifikátory a použitelná čísla exportuje jako čísla. Náhradní názvy přeskakují jména původních listů. Kontrola čte exportní XLSX přímo přes ExcelJS. |
| Střední | Chyba PDF mohla ukončit import před uvolněním workeru. Opakované kliknutí na PPTX mohlo znovu načíst exportní knihovnu a spustit více exportů. | PDF worker se uvolňuje i při chybě. PPTX sdílí načtení knihovny, používá časový limit a zámek exportu. Testy pokrývají opakovaný poškozený PDF, následující platný PDF, neúspěšný první export a rychlé opakování. |
| Střední | Odstranění položky nemělo vlastní bod obnovy. | Před potvrzeným odstraněním se pořídí místní bod obnovy. Test obnoví text odebraného dokumentu přes **Body obnovy**. |
| Nízká | Poškozený ZIP nebo JSON hlásil chybu knihovny. | Česká zpráva vysvětlí, který soubor zkusit znovu. Test ověří zachování rozepsaného chatu, následující platný import a dva úplné ZIP exporty. |

Na verzi 3.1 byly reprodukovány blokace při výpadku API, krok Znovu po obnově, závod katalogů a zobrazení identifikátoru bez nul. Pokusy s vadnou obálkou SSE a neplatnými soubory v nové sadě používají běžná chybná testovací data.

## Funkce a ovládání

| Skupina | Funkce a rozhodnutí |
|---|---|
| Zásadní | Chat, modely FREE ONLY, projekty, zálohy, dokumenty, tabulky, aplikace, editor a náhled zůstávají dostupné z pracovní plochy. Prázdný chat nabízí **Nastavit AI** a **Vyzkoušet ukázku**. |
| Užitečné doplňky | Grafy, prezentace, import a export, tmavý režim a historie mají původní pracovní postup. Režimy v chatu zobrazují české názvy se stejnými uloženými hodnotami. |
| Pokročilé | GitHub je v **Nástroje Pro**. Asistenti a Body obnovy jsou v téže nabídce. Aktivní asistent má zkratku v chatu. Technické nastavení poskytovatelů je v části **Nastavení pro správce**. Agent Studio, práce s repozitáři, benchmarky a nasazení statiky zůstávají dostupné. |
| Duplicity a pozůstatky | Odstraněné jsou duplicitní zkratky v prázdném chatu a liště psaní. Funkce mají vlastní místa v nabídce. Odstraněn je nepoužitý import `operation`. Všechny přímé produkční závislosti mají použití v aplikaci nebo při sestavení. Verze závislostí kandidát nemění. |

## Naměřený výkon

Místní produkční sestavení, Chromium 156, nový profil pro každý průchod, jeden zahřívací a sedm měřených průchodů. Čas je medián od začátku navigace k zobrazení nadpisu prázdného chatu. Objem je `encodedBodySize` požadavků na JavaScript.

| Měření | 3.1 | 3.2 |
|---|---:|---:|
| Přenesený JavaScript při otevření | 618 003 bajtů | 516 291 bajtů |
| Počet požadavků na JavaScript | 9 | 8 |
| Zobrazení pracovního prostoru | 363 ms | 278 ms |

Editory a formátový import se načítají podle použití. Při hledání se netvoří JSON celé konverzace nebo historie verzí položky. Přehled souborových bloků v chatu se přepočítá jen při změně svého obsahu. Pro tyto dvě změny nejsou uváděna samostatná časová měření. Reprodukce je v [TESTING.md](TESTING.md).

## Výsledky testů

- Node 24, čistá instalace přes `npm ci`, lint, typecheck a produkční build prošly. Prošla i kontrola nepoužitých lokálních deklarací.
- Vitest 94/94. Playwright 81/81 v Chromium, z toho 13 nových scénářů pro 3.2. Po aktualizaci testů pro nové umístění tlačítek a text katalogu proběhla celá sada znovu. Scénáře pokrývají také starší uložené projekty, dvě karty současně, přerušení streamu, vyčerpání kvóty, dlouhý chat, projekt s 53 soubory a dokument s 6 004 slovy.
- Místní HTTPS smoke test prošel. `npm audit` i `npm audit --omit=dev` uvedly 0 známých zranitelností.

## Bezpečnost a připravenost

- **FREE ONLY.** Server dál porovnává výběr s ověřeným katalogem a odmítá placené či cenově neověřené volby. Testy zahrnují i staré povolení placených modelů. Místní HTTPS smoke test používá přihlašovací cookie s atributy HttpOnly, SameSite a Secure a ověřuje blokování API bez relace a s cizím původem.
- **Klíče a data.** Klíče zůstávají v serverovém prostředí. V sestaveném klientském JavaScriptu kontrola nenašla přímé čtení proměnných `DESK_PASSWORD`, `OPENROUTER_API_KEY`, `GITHUB_DESK_TOKEN` ani `VERCEL_TOKEN`. Testované odchozí cesty používají omezení endpointů a filtr citlivých údajů. Filtr je heuristický. Záloha a IndexedDB jsou čitelné osobou s přístupem k profilu.
- **Náhled.** Generovaný kód běží v neprůhledném rámci. Regrese ověřují oddělení od rodičovských dat, blokování vzdáleného obrázku a funkci místního náhledu. Tato izolace běžných prostředků nepředstavuje úplnou ochranu proti úmyslně škodlivému HTML. Pro soubory neznámého původu je vhodný oddělený profil a síťové omezení.
- **Přístup.** Běh agenta stále vyžaduje otevřenou kartu. Ochrana přihlášení a limity procesu potřebují pro víceinstanční hosting ochranu na vstupu. Převody Office a PDF zachovají běžný obsah podle podporovaného formátu, věrný převod libovolné sazby zůstává omezený.
- **Hosting.** Produkční Next.js build a místní HTTPS průchod jsou podklad pro nasazení. Vercel a OpenRouter nejsou z této relace dostupné přes cloudový proxy server. Živý bezplatný model, ostré nasazení, přístup z druhého zařízení a vánoční odkaz zbývají ověřit.
