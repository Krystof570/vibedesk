# VibeDesk 4.0 · závěrečný nezávislý audit

**23. prosince 2026 · Windows x64 a web · [vydání 4.0.0-rc.4](https://github.com/Krystof570/vibedesk/releases/tag/v4.0.0-rc.4)**

**119/119** testů Vitest · **92/92** scénářů Chromium · **2/2** spustitelné soubory Windows · **0** živých generování AI

**Verdikt pro předání dárku — zatím podmíněně.** Pro místní práci s dokumenty, tabulkami a projekty bych RC4 předal po ověření instalace a zálohy na cílovém počítači. Jako hotový nástroj pro člověka závislého na každodenní tvorbě s AI ho zatím nedoporučuji. Chybí ověřený průchod od přihlášení ke skutečnému bezplatnému modelu přes vygenerování použitelného projektu až po jeho následnou úpravu. Z pěti úloh nelze vyvodit kvalitu modelu. Historická ukázka kliniky navíc neprošla žádnou ze tří funkčních kontrol.

- **Prokazatelný přínos RC4** je ochrana rozepsané práce po selhání zápisu, dodržení místního režimu při práci se snímky a konec automatického spouštění Gitu při importu.
- **Největší rizika při předání** jsou neověřená dostupnost AI, nepodepsané Windows soubory, pomalý start přenosné verze a závislost lokálních dat na konkrétním profilu.
- **Náklady na modely** byly nulové. Počet skutečných generování byl nula. Žádné AI službě se nepředával soukromý klíč, přihlášení převzaté z jiného produktu ani požadavek s placeným tarifem.

## Co bylo skutečně ověřeno

Větev [release/v4.0-final-audit](https://github.com/Krystof570/vibedesk/tree/release/v4.0-final-audit) vychází přímo z [4db2dc2](https://github.com/Krystof570/vibedesk/commit/4db2dc209ea2a8ace1aca34417f47090acf02354) na `release/v4.0-universal-workspace`. Zdroj sestavených programů je [e3e9170](https://github.com/Krystof570/vibedesk/commit/e3e9170e3b83dc570ade80bec2137b7a18c6a975). Následné změny ve větvi obsahují kontrolní scénáře, opravu rozložení a odkazy webové stránky stahování a dokumentaci. V nastavení zabaleného Desktopu vede kontrola aktualizací přímo na GitHub Releases. Pro sestavení aktuálního webu použij auditní větev, tag vznikl ještě před získáním finálních kontrolních součtů. Vydání nezahrnuje nasazení webu ani úpravu hlavní větve.

| Prostředí | Co běželo | Hranice důkazu |
|---|---|---|
| Linux, Node 24.22.3, Chromium 156.0.8078.79 | Produkční sestavení Next.js, skutečné události klávesnice, kliknutí, IndexedDB, iframe, stahování, obnova a vynucený pád vykreslovacího procesu | Automatizace Playwright. Zúžený viewport a omezení CPU jsou aproximace mobilu a slabého počítače. |
| Server a HTTPS na loopbacku | Skutečné přihlášení do dočasné relace, certifikát důvěryhodný jen pro test, CSP, kompilátor WASM, odmítnutí cizího originu, cookies, odhlášení, limit API | Testovací heslo a šifrovací tajemství, bez přístupu k produkčnímu nasazení. |
| Spravovaný Windows runner | Stažení RC3, instalace, oba spustitelné programy, aktualizace na RC4, izolovaný profil, místní server, pád, další start a odinstalace | Tichá instalace pro jednoho uživatele. Výběr testovací složky předal automat dialogu. Není ověřen domácí počítač příjemce ani celý průvodce instalátorem. |
| Služby AI | Skutečná obsluha API a streamů, kontrolované katalogy, chybové odpovědi a předem dané návrhy změn | Žádná skutečná inference, účtování nebo dostupnost konkrétního tarifu. Přihlášení Google i OAuth OpenRouteru ověřeny na testovacích odpovědích. |

**Regrese.** Po `npm ci` prošlo na výchozím zdroji 109/109 testů a produkční build. Po úpravách prošly `npm run lint`, `npm run typecheck`, `npm test` (119/119 v osmi souborech), `npm run build` a `npm run test:e2e` (původně 91/91 za 6,2 minuty, po přidání kontroly rozložení 92/92 za 5,6 minuty). Při opakování jsem jeden běh zastavil kvůli nalezené chybě stránky stahování a další přerušilo obnovení prostředí. Výsledek 92/92 pochází z nového úplného běhu po opravě. Zahrnuty jsou scénáře Pro včetně Business Workspace a změny režimu DEBUG, práce s přílohami, Office, projekty, staršími zálohami, prvním spuštěním a oběma motivy. Cílená sada po opravách prošla 18/18. Testy API, načítání a jednotlivé skripty níže nejsou přičítány k číslu 92. [Opakování testů](TESTING.md)

## Nálezy a opravy podle dopadu

| Priorita | Problém a pozorovaný dopad | Změna a kontrola |
|---|---|---|
| P0 | Po chybě IndexedDB skončil příznak probíhajícího zápisu. Opuštění stránky už nehlídalo nejnovější neuložený koncept. Původní test ochrany vrátil `false`. | Samostatný stav neuložených změn trvá i po chybě a konfliktu. Test ověřil poslední text v záloze, nový pokus o zápis a reload. Electron nabízí zůstat v aplikaci a ukončuje server až při skutečném odchodu. [a8283ac](https://github.com/Krystof570/vibedesk/commit/a8283ac) |
| P0 | Import nativní složky automaticky volal Git. Ten může číst konfiguraci nadřazeného projektu a spouštět externí pomocné programy. | Prosté otevření čte kopii souborů. Git se nabízí jen pro skutečný adresář `.git` ve vybrané složce, výchozí volba souhlas neudělí. Určen je přesný kořen a metadata, vypnuty hooky, fsmonitor, dotazy terminálu a automatické dočítání objektů. Test podadresáře a odmítnutí. Git povolit jen důvěryhodným projektům. [1242d63](https://github.com/Krystof570/vibedesk/commit/1242d63) |
| P0 | Porovnání snímků mohlo změnit místní režim na Vision. Před opravou se vedle Ollamy vyžádal i katalog OpenRouteru. Přenos obsahu snímků do cloudu nebyl prokázán. | Režim Lokálně zůstává u snímků, úprav i návrhu jiné trasy. Test se současně dostupným cloudovým účtem kontroluje skutečný seznam požadovaných poskytovatelů. [b7a1298](https://github.com/Krystof570/vibedesk/commit/b7a1298) |
| P1 | Import rozpracované zálohy mohl zobrazovat úlohu jako běžící, i když původní proces skončil. Panel mohl mířit na chybějící položku. | Projekt, záloha a načtení z databáze používají shodnou přípravu. Přerušené plánování i běh se pozastaví, model patří projektu a neplatný odkaz se zruší. Testy zahrnují starší záznam bez revize, obnovu a druhou kartu. |
| P1 | ZIP mohl vypadat kompletní i při vynechání citlivých, příliš velkých nebo neplatných položek. Desktop mohl uvádět zavádějící počet souborů. | Oznámení uvádí počet vynechaných položek bez jejich obsahu. Počty zahrnují i druhou fázi čtení archivu. Ověřen smíšený ZIP a samostatný import místní složky. |
| P1 | Test připojení obcházel čekání po chybě poskytovatele. Tři kontroly mohly znamenat tři požadavky při platném Retry-After. | Připojení a diagnostika sdílejí kontrolu čekací doby. V testu po opravě odešel jeden požadavek. Selhání připojení se zaznamená včetně časového limitu. |
| P1 | Vybraný lokální model mohl ustoupit jinému v automatickém pořadí. Při obnově se znovu sestavoval jiný seznam služeb. | Výběr ukládá konkrétní identifikátor, ruší zastaralý seznam a hlídá aktuální projekt. Nabídka obnovy používá stejné povolené trasy a respektuje vypnutí služeb. |
| P1 | Při obsazeném portu byl obecný popis chyby málo užitečný. První běh RC4 nedoložil správný dialog. | Dialog uvádí číslo portu. Kontrola ve Windows čte text, ověřuje nulový počet čekajících spojení k cizímu posluchači a zachování portu profilu. Původní společná kontrola neumožnila rozlišit chybu titulku a chování při zavření. [Neúspěšný běh](https://github.com/Krystof570/vibedesk/actions/runs/51393533184) · [opakování](https://github.com/Krystof570/vibedesk/actions/runs/51443305564) |
| P1 | Webová stránka `/desktop` přebírala vodorovné rozložení a ořez pracovní plochy. Při šířce 390 px zabíral obsah 975 px a tlačítka se nedala běžným svislým posouváním zobrazit. Původní kontrola našla odkazy v DOM a problém přehlédla. | Samostatná stránka používá blokové rozložení a zalamování dlouhých údajů. Na původní verzi selhal nový test šířky. Po opravě prošla dostupnost obou EXE i jejich SHA-256 při 390 a 1366 px, navíc ověřeny šířky 320, 768, 1024 a 1920 px. [Před](docs/final-audit/download-mobile-before.png) · [po](docs/final-audit/download-mobile.png) |
| P2 | Dvě volby úvodního průvodce vedly na tentýž krok. Služby bez povolené inference nabízely výběr modelu. Odpojení mohlo naznačovat odstranění klíče i při nedostupném trezoru. | Průvodce vysvětluje místní práci a doporučený postup, OAuth se ukazuje jen při dostupnosti. Diagnostické služby nenabízejí generování. Odpojení rozlišuje relaci a trezor. |

**Odstraněné duplicity.** Zmizely dvě nadbytečné vstupní volby, druhá implementace ověřování připojení, oddělené filtrování tras pro obnovu a rozdílná příprava projektu při načtení a importu. Žádná změna formátu úložiště, mazání uživatelských dat nebo plošné odstraňování závislostí. Kontrola nepoužitých proměnných a parametrů TypeScriptu prošla. Pro ověřitelné závislosti existují odkazy i mimo hlavní komponenty, například v CSS, pracovnících a přípravě distribučních souborů.

## Pět pracovních úloh

Zadání lze znovu použít pro živé hodnocení. V tomto běhu spouští [scénáře](checks/final-workflows.mjs) místní podklady a dvě předem sestavené odpovědi. Známky od 1 do 10 se vztahují k viditelnému výsledku a průchodu editorem. Sloupec přesnosti hodnotí zachování zamýšlené změny nebo referenčních hodnot. **Žádná známka nehodnotí schopnost skutečné AI.**

| Úloha | Vzhled | Funkčnost | Přesnost | Stabilita | Pokračování |
|---|---:|---:|---:|---:|---:|
| Klinika, ručně opravená kopie | 5 | 6 | 7 | 8 | 7 |
| CRM, předem připravený návrh | 6 | 8 | 9 | 9 | 9 |
| Finance, místní HTML a tabulka | 7 | 8 | 9 | 9 | 8 |
| Dokument, místní editor a export | 7 | 9 | 10 | 9 | 9 |
| Ceník, návrh jedné změny ve 100 souborech | 4 | 9 | 10 | 9 | 9 |

1. **Zubní klinika.** „Navrhni prémiový česko-anglický web soukromé ordinace. Propoj tým, služby, ceník a rezervaci. Na mobilu zachovej jazyk a po vyplnění ukaž místní potvrzení bez odeslání údajů.“ Oba [historické ZIPy](docs/v2.1/studio-pramen/) samostatně dosáhly **0/3**. Odkaz zůstal „Kontakt“, potvrzení bylo skryté a pozadí hlavní sekce neodpovídalo požadavku. Kopie upravená ve skriptu prošla **3/3 při 390 px**, včetně přechodu mezi stránkami. VibeDesk zobrazil zubní variantu a umožnil vyplnit a odeslat fiktivní formulář. Zástupná fotografie, neúplná lokalizace a místní potvrzení nestačí pro komerční web. Původní archivy zůstaly zachované. Tyto tři neúspěchy se týkají obsahu historického projektu. Do výsledků funkčních testů editoru je nezapočítávám.
2. **CRM.** „V oddělených HTML, CSS a JavaScriptu vytvoř adresář zákazníků s přidáním, hledáním a odstraněním. Zachovej data po otevření.“ Simulovaný SSE návrh prošel revizí a schválením. V náhledu šly přidat dvě osoby, filtrovat, jednu smazat a zbývající obnovit po zapnutí ukládání dat náhledu. Export a opětovný import JSON vytvořil nové ID s obsahově shodnými položkami projektu. Přenos interního úložiště náhledu mezi zařízeními nebyl prokázán. Chybí víceuživatelský backend.
3. **Finance.** „Přepínej leden a únor, zobraz výnosy, náklady, zisk a marži. Ve zdrojové tabulce přepočítej graf při změně nákladů.“ Připravený dashboard přepnul výsledek z 37 000 Kč na 58 000 Kč a ukázal marži 63,0 %. Po reloadu bylo nutné znovu zvolit Náhled a měsíc. Samostatný test tabulky ověřil změnu 14 000 → 9 000, export XLSX a obnovený graf. Jde o dvě samostatné ukázky bez živého účetního zdroje.
4. **Editovatelný dokument.** „Připrav předávací plán portálu s kritérii, vlastníky a termíny. Přesuň předání z 21. na 22. prosince a zachovej tabulku v DOCX.“ Po reloadu a editaci obsahovalo XML exportu tabulku a nový termín, původní už chyběl. [Delší scénář](unified-benchmark.spec.ts) navíc prošel deseti úpravami dokumentu o 6 004 slovech, historií a opětovným načtením dokumentu s 12 tabulkami. Vzhled v samostatném Microsoft Wordu se neověřoval.
5. **Existující projekt.** „Změň jen cenu v ceníku z 900 na 800 Kč. Zachovej navigaci, tlačítko a ostatních 99 souborů.“ Po schválení simulovaného návrhu a obnově fungovala navigace i výsledek tlačítka 42. Po rozbalení ZIPu souhlasily bajty všech 100 souborů s očekávaným výsledkem. Nesouvisející záznam se nedostal do požadavku. Další projekt s 53 soubory a 10 103 řádky ověřil přidání modulu a návrat hodnoty z 28 na 20. Jednoduchá testovací stránka slouží k měření přesnosti, vizuálně je strohá.

## Poskytovatelé a nechtěné náklady

Žádná z devíti služeb neměla pro audit k dispozici ověřenou, bezplatnou živou inferenci. Na pevných místních portech před testem neběžel model. Pro testy nespouštíme externí agenty, nezískáváme jejich přihlašovací údaje a nevyužíváme předplatné jiné aplikace.

| Integrace | Automaticky ověřeno | Co zůstává omezené |
|---|---|---|
| OpenRouter | Průvodce, chybný a náhradní testovací klíč, relace, odpojení, PKCE a vazba callbacku, ceny katalogu, nulové cenové stropy, stream i kvóta. Odpovědi simulované. | Živé přihlášení, bezplatná kapacita a kvalita modelu neověřeny. |
| Gemini | Testovací klíč je vázán na konkrétní projekt a model. Ověření vypnuté fakturace se opakuje před generováním. Nejasný stav přístup nepovolí. | Vyžaduje funkční konfiguraci ověření fakturace. Žádné skutečné přihlášení ani fakturační dotazy. |
| Groq | Simulovaná diagnostika a katalog. Ani známá cena v katalogu nedokazuje bezplatnost účtu. | Generování v této verzi blokováno. |
| Anthropic | Simulovaný katalog, formát hlaviček a oddělení ověření připojení od inference. | Generování v této verzi blokováno. |
| Ollama | Reálné HTTP na 127.0.0.1, port 11434, emulovaný server, katalog, souhlas a povolený model, SSE a zamítnutí placené volby. | Bez skutečného procesu Ollama, vah a měření výkonu modelu. |
| LM Studio | Stejná cesta na portu 1234 s vlastním testovacím modelem, kontrolou cílové adresy a bez předání do cloudu. | Bez skutečného procesu LM Studio a vah. |
| Claude Code | Kontrola dostupnosti spustitelného souboru. V testovaném Linuxu nenalezen. | Ruční předání zkopírovaného úkolu, bez automatického běhu. |
| Codex | Místní kontrola našla příkaz v PATH. | Ruční předání. Nález příkazu nedokládá autentizaci ani volání služby. |
| Google Antigravity | Kontrola implementace externího odkazu a nabídky předání. | Bez detekce instalace, přímého řízení a přihlášení. |

### Odolnost přenosu a limity

- [Místní HTTP test](checks/final-local.mjs) spustil oddělený server se dvěma simulovanými službami. Došlo přesně ke dvěma povoleným voláním generování. Placené pokusy skončily stavem 403 a 61. požadavek ve sledované skupině stavem 429. Limit se ověřoval v jednom procesu.
- [Testy API](desktop/desktop-api.test.ts) pro stavy **401, 403, 429, 500, 502 a 503** poslaly pro každý stav tři pokusy. Vždy proběhl jedno čtení katalogu a jedno volání simulátoru generování. Dalším pokusům zabránila čekací doba. Test kontroluje i skrytí textu chyby s testovacím klíčem. U 429 respektuje 240 sekund Retry-After a vysvětlí denní kvótu.
- Pokračování se povoluje pouze u povolených poskytovatelů. Ověřeno zachování zadání, přepnutí po porušeném streamu, zákaz přepnutí po výslovném zrušení a globálním limitu, ochrana proti dvojímu odeslání a obnovení čekací doby po načtení. Prodlužování pauzy je omezené. Stav ochrany serveru je v paměti jedné instance.
- Zkouška přes HTTP s mlčícím místním simulátorem a nastaveným limitem 30 s skončila po 30,314 s. Po hlavičkách HTTP 200 přišla chyba 504 v SSE bez falešného DONE. Další pokus vrátil HTTP 504. [Záznam](docs/final-audit/timeout.json) ukazuje jediné volání modelového endpointu a uzavření spojení. Jednotkový test tichého proudu po první části používá zkrácený limit 25 ms, stav 504 a ověřuje uvolnění čtečky. Samostatně prošly poškozený katalog, chyba po hlavičkách, neúplná událost, chybějící DONE, přerušený soubor a pokračování bez opakování hotové části. Neúplný návrh nelze považovat za hotový projekt.
- **FREE ONLY** vynucuje i server. Neznámá cena není bezplatná. Připojení ke skutečné službě přesto vyžaduje ověřit tarif a poskytovatele. Pokud místní port obsluhuje vzdálená proxy, samotná adresa nezaručuje místní ani bezplatný provoz.

## Výkon a stabilita

Produkční web na stejném linuxovém prostředí se dvěma vCPU a 8 GiB. První načtení je zahřívací, dalších sedm běží v novém kontextu při 1366 × 768. Čas se měří do zobrazení úvodního nadpisu. Zátěž má jeden souvislý průchod na verzi při 1440 × 900. Časy uživatelských operací obsahují kroky Playwrightu a čekání na uložení. P95 označuje hranici pro 95 % měření.

| Ukazatel | Základ 4db2dc2 | Opravený kandidát |
|---|---:|---:|
| Web připravený, medián | 1 064 ms | 998 ms |
| Počáteční skripty, 8 odpovědí | 522 978 B | 523 288 B |
| 50 výměn v chatu, medián / P95 | 137 / 240 ms | 157 / 347 ms |
| Import ZIPu se 100 soubory | 680 ms | 492 ms |
| 100 přepnutí projektů, medián / P95 | 326 / 472 ms | 303 / 430 ms |
| 20 zápisů s 4× omezeným CPU, medián / P95 | 261 / 531 ms | 117 / 199 ms |
| Celý zátěžový scénář | 53,35 s | 49,00 s |
| JS paměť po úklidu, start / maximum / konec | 6,6 / 14,0 / 13,1 MiB | 6,7 / 14,0 / 13,1 MiB |

**Nečinná stránka.** Po třísekundovém ustálení úvodní stránky naměřil Chromium DevTools Protocol během 60,006 s celkem 79 ms úloh vykreslovacího procesu, žádný nový přepočet rozložení ani další volání API. Počet posluchačů událostí se změnil z 374 na 357. Současně běžela jiná testovací karta v oddělené instanci prohlížeče. Jde o čas úloh stránky, nikoli vytížení celého procesoru. [Záznam](docs/final-audit/idle.json) · [skript](checks/final-idle.mjs)

**Chat má horší výsledek.** Medián vzrostl o 20 ms a P95 o 107 ms. Z jediného páru běhů nelze určit příčinu ani prohlásit celkové zrychlení. Při přepínání se paměť vracela z přibližně 14 na 13 MiB. Krátká série nevylučuje úniky v jiných částech aplikace. Měřila se obsazená JS halda po vynuceném úklidu, celková pracovní paměť procesů Windows je popsána zvlášť.

[Načtení před](docs/final-audit/load-before.json) · [po](docs/final-audit/load-after.json) · [zátěž před](docs/final-audit/stress-before.json) · [po](docs/final-audit/stress-after.json) · [měřicí skript](checks/final-load.mjs)

- Po 50 simulovaných požadavcích bylo po reloadu přesně 50 zpráv uživatele a 50 odpovědí. ZIP s 99 JSON a jedním HTML prošel importem, kliknutím v náhledu a porovnáním všech rozbalených bajtů po exportu. Střídavé otevření projektů stokrát ověřilo i přepínání obsahu. Po zpomalení CPU zůstala po načtení dvacátá změna.
- Stream s přerušením přes reload proběhl za 99,487 s bez duplicit. Samostatný desetiminutový přenos testovacích dat přímo do prohlížeče trval 600,317 s. Po přijetí a obnovení fungoval interaktivní náhled. Tento test obcházel poskytovatele a časový limit produkčního serveru.
- Po načtení aplikace byla odpojena síť, dopsána a uložena část dokumentu. Následoval vynucený pád vykreslovacího procesu Chromium. Nová karta po návratu sítě obsahovala poslední zápis. Nepokrývá to první načtení webu zcela bez sítě ani pád během ještě nepotvrzeného zápisu.
- Přes skutečné serverové rozhraní se simulátorem Ollamy běžely souběžně tři přenosy do konce SSE. Doby byly 60,091 s, 180,108 s a 300,119 s. Místní limit byl pro tuto zkoušku nastaven na 660 s. Výchozí limit je 270 s. [Skript](checks/relay-duration.mjs)

## Windows a distribuce

[Veřejné soubory RC3](https://github.com/Krystof570/vibedesk/actions/runs/51391656368) byly staženy a znovu spuštěny pro tento audit. Velikost i SHA-256 souhlasily se starým manifestem. [Sestavení a kontrola tagu RC4](https://github.com/Krystof570/vibedesk/actions/runs/51444669498) proběhly samostatně. Měření níže používá tag, protože opakované sestavení stejného zdroje může vytvořit jiné bajty.

| Windows x64 | RC3 | RC4 z tagu |
|---|---:|---:|
| Setup, velikost souboru | 139 099 038 B | 139 102 490 B |
| Portable, velikost souboru | 124 927 386 B | 124 934 919 B |
| Nainstalovaná aplikace, první okno / RAM | 696 ms / 461 MiB | 950 ms / 450 MiB |
| Přenosná aplikace, první okno / RAM | 32 431 ms / 466 MiB | 33 932 ms / 468 MiB |

Čas od spuštění po první okno s titulkem, kontrola po 300 ms. Paměť je součet pracovních sad procesů VibeDesk Desktop tři sekundy po detekci okna, sdílené stránky může počítat vícekrát. V tabulce je po jednom měření z různých běhů Windows. Start instalované aplikace po aktualizaci může využít cache. Doba do plné interaktivity může být vyšší. Při nezávislém opakování na stejných souborech RC4 to bylo 19 814 ms a 469 MiB u přenosné verze a 624 ms a 448 MiB po instalaci. Rozptyl je velký. **Pro běžnou práci doporučuji instalovanou verzi.**

1. Instalátor NSIS pracoval v profilu jednoho uživatele s cestou obsahující „Příliš žluťoučký kůň“ a „Instalace VibeDesk“. Obě varianty se otevřely i při běžném startu bez Playwrightu. Hlubší kontroly proběhly v nainstalovaném Electronu s aktivním sandboxem, zavřenými DevTools a bez přístupu k Node přes `window.require`.
2. Přes UI byla otevřena pracovní kopie projektu „projekt Žluťoučký“, vynechán testovací soubor prostředí, v náhledu proběhl klik s výsledkem „Funguje“. Po novém spuštění se projekt obnovil. Automatizace nahradila vrácenou cestu systémového výběru složky. Windows `safeStorage` šifroval neškodný testovací řetězec a po restartu jej dešifroval. V jednotkovém testu trezoru je šifrovací služba simulovaná.
3. Na RC3 byl uložen český koncept. Instalace RC4 do stejného adresáře zachovala profil, původní port i text. Při obsazení portu jiným posluchačem nebylo navázáno spojení a aplikace zobrazila chybu. Změnu verze ověřila aplikace přes vlastní číslo verze.
4. Násilně byl ukončen pouze místní server určený podle naslouchajícího portu a PID pomocného procesu Electronu. Automat v tomto testu potlačil chybový dialog. Aplikace se uzavřela, následný start obnovil koncept. Nejde o samočinné obnovení bez zásahu uživatele.
5. Ověřen konec spouštěče a procesů pojmenovaných VibeDesk Desktop, odinstalace a odstranění hlavního EXE. Test nedokazuje smazání profilu ani všech stop instalace. [Windows scénář](desktop/windows-audit.ps1) · [životní cyklus](desktop/lifecycle.mjs) · [nativní test](desktop/smoke.mjs)

[Druhé ověření přesně stejných souborů z tagu](https://github.com/Krystof570/vibedesk/actions/runs/51446292898) navíc prošlo skutečným zápisem prázdného šifrovaného trezoru přes IPC, kontrolou odšifrovaného obsahu a otevřením trezoru po restartu. Dočasný profil neobsahoval skutečný API klíč. Vložená chyba jediného zápisu IndexedDB vyvolala upozornění. Při pokusu zavřít skutečné okno test automaticky zvolil bezpečnou výchozí odpověď nativního dialogu. Okno zůstalo otevřené a opakovaný zápis přežil obnovení. [Snímek chyby](docs/final-audit/failed-write.png)

### Integrita

| Soubor | SHA-256 z běhu tagu |
|---|---|
| [Setup.exe](https://github.com/Krystof570/vibedesk/releases/download/v4.0.0-rc.4/VibeDesk-Desktop-4.0.0-rc.4-x64-Setup.exe) | `cd404f7d9264459af40901af138662657632978c77cc377c5bf5d75022bba291` |
| [Portable.exe](https://github.com/Krystof570/vibedesk/releases/download/v4.0.0-rc.4/VibeDesk-Desktop-4.0.0-rc.4-x64-Portable.exe) | `933682eb4ab6c1bf177ef4b5f127b938ca821dfdaf261389945d121ff51c133a` |

Při kontrole neveřejného konceptu jsem porovnal stažené programy s údaji o velikosti a SHA-256 z Windows runneru, kontrolním souborem, údaji GitHub Releases a manifestem pro web. Po zveřejnění jsem všechny tři soubory znovu stáhl bez přihlášení. Jsou bajt po bajtu shodné s ověřeným konceptem. [Manifest a oprava webového stahování](https://github.com/Krystof570/vibedesk/commit/32432e7) jsou v samostatné větvi. Dřívější vydání zůstala zachována.

[Poslední kontrola veřejného vydání na čistém Windows runneru](https://github.com/Krystof570/vibedesk/actions/runs/51448140867) znovu stáhla a ověřila velikost i SHA-256 obou veřejných EXE. Přenosná verze otevřela okno za 25 121 ms při 470 MiB, instalovaná za 975 ms při 460 MiB. Prošly také nativní import, náhled, restart, šifrovaný trezor, ochrana po selhání zápisu a odinstalace.

**Soubory nemají digitální podpis vydavatele.** Windows může zobrazit SmartScreen. Kontrolní součet pomůže porovnat stažené bajty, identitu vydavatele sám nezaručuje. Přiložen je [SHA256SUMS.txt](https://github.com/Krystof570/vibedesk/releases/download/v4.0.0-rc.4/SHA256SUMS.txt).

## Bezpečnost a revize zdrojů

Audit zahrnoval mapování zdrojů a závislostí, statické kontroly, cílenou ruční revizi kritických cest a spouštění scénářů. Každý řádek a všechny kombinace voleb ručně prověřeny nebyly. Jde o časově omezenou kontrolu a výsledky platí pro testované konfigurace.

| Oblast | Kontrola a výsledek |
|---|---|
| Účty, OAuth, cookies | Kontrola přesného originu, stavu, nonce, povolených Google účtů a podpisu OIDC, vazby OpenRouter PKCE na relaci, oddělení dat dvou účtů. HTTPS test ověřil Secure, HttpOnly, SameSite=Strict, odmítnutí cizího originu, vymazání cookie klíče a odhlášení. Nesprávný formát tajemství neaktivoval osobní klíče. Se správným dočasným tajemstvím zkouška prošla. |
| Citlivá data | Klíče relace jsou šifrované a vázané na službu a relaci. Testy kontrolují výměnu, odstranění a skrytí testovacího klíče v chybě i při rozdělení ozvěny mezi události streamu. Záloha, kterou uživatel naplnil citlivým zdrojovým textem, citlivá zůstává. |
| Náhled, XSS | Spuštění aplikačního kódu probíhá v rámci se sandboxem `allow-scripts` bez stejného původu. Kontrola CSP, oddělení profilového a projektového úložiště, kompilace ve workeru a validace zpráv rámce. Ověřeny interaktivní HTML i TSX, izolace a opakovaný přechod do náhledu. |
| SSRF a poskytovatelé | Vlastní URL se prověřují před síťovým požadavkem. Testy blokují vnitřní adresy. Místní server má úzkou výjimku pro zvolené porty a výslovně schválené modely, přesměrování je zakázáno. Testování probíhalo nad vlastními komponentami a testovacími hodnotami. |
| Electron, IPC a soubory | Prověřeny předem definované IPC funkce, původ rámce, oprávnění hlavního procesu, ověření lokálního API, omezení navigace, symlinky, názvy tajných souborů, velikost a obsah importu. Bez svévolného spuštění příkazu z textu projektu. Git má samostatný souhlas. |
| Závislosti a historie | Plné `npm audit` i `npm audit --omit=dev` vrátily 0 známých zranitelností. Instalace upozornila na zastaralé nepřímé balíčky, mimo jiné inflight, glob 7 a rimraf 2 ve větvi electron-builder. Není prokázán únik paměti ve spuštěném editoru. Gitleaks 8.30.1 s redakcí zkontroloval rozsah `e929f1c..HEAD` bez nálezu. Na Windows prošla i kontrola rozbaleného spouštěče, serveru, zakázaných souborů a generovaných údajů Next.js. |

## Snímky z ověření

Snímky jsou z reálného běhu aplikace. Text, zákazníci a finanční čísla jsou testovací. Snímky Windows pocházejí z balíku nainstalovaného na runneru.

![První spuštění nainstalované aplikace na Windows](docs/final-audit/rc4-welcome.png)

| Krok | Otevřít původní snímky |
|---|---|
| Windows, kontrola projektu | [Náhled RC3](docs/final-audit/rc3-preview.png) · [náhled RC4](docs/final-audit/rc4-preview.png) · [simulované selhání zápisu](docs/final-audit/failed-write.png) |
| Stahování | [Původní desktop](docs/final-audit/download-before.png) · [opravený desktop](docs/final-audit/download.png) · [původní mobil](docs/final-audit/download-mobile-before.png) · [opravený mobil](docs/final-audit/download-mobile.png) |
| Web a zátěž | [Mobilní pracovní plocha](docs/final-audit/svetly390.png) · [100 zpráv](docs/final-audit/chat.png) · [100 souborů](docs/final-audit/files.png) · [psaní offline](docs/final-audit/offline.png) |
| Klinika a CRM | [Klinika](docs/final-audit/klinika.png) · [potvrzení formuláře](docs/final-audit/formular.png) · [kontrola více souborů](docs/final-audit/revize.png) · [CRM](docs/final-audit/crm.png) |
| Finance, dokument, změna projektu | [Přepnutý měsíc](docs/final-audit/finance.png) · [graf tabulky](docs/final-audit/graf.png) · [plán předání](docs/final-audit/dokument.png) · [změna ceníku](docs/final-audit/diff.png) |

![Detail jediné požadované změny ceny v projektu se 100 soubory](docs/final-audit/diff.png)

## Hodnocení a otevřená rizika

Hodnocení vyjadřuje technický úsudek nad pokrytými postupy. Desítka znamená bez výhrad v určeném rozsahu. U celé oblasti AI hodnotím ověřenost a připravenost integrací.

| Oblast | Body z 10 | Hlavní omezení |
|---|---:|---|
| Ukládání, zálohy a obnova | 9 | Trvalé uložení závisí na profilu a jeho kapacitě. Pád před dokončením zápisu může poslední změnu ztratit. |
| Projekty, diff a izolovaný náhled | 8 | Velké projekty s obrázky a hlubokými závislostmi mohou narazit na limity importu. |
| Dokumenty, tabulky a export | 8 | Struktura a opětovné načtení prošly, vizuální shodu složitých exportů v Office je třeba ověřit zvlášť. |
| Stabilita a zpracování chyb | 8 | Bez několikadenního provozu a testu vypnutí počítače při zápisu. |
| První spuštění a české ovládání | 8 | Přetrvávají odborné názvy režimů a husté ovládání u užších rozložení. Bez uživatelské studie s příjemcem. |
| Bezpečnost | 8 | Rozsah kontrol je omezený. Filtry citlivých souborů závisejí mimo jiné na názvech. Chybí podpis vydavatele. |
| Desktop a distribuce | 8 | Ověřené x64 na runneru, chybí fyzické Windows 10 a 11 s běžným antivirem a osobním profilem příjemce. |
| Výkon | 7 | Horší P95 chatu, proměnlivý start přenosné verze a chybějící fyzický slabší notebook. |
| Údržba kódu | 6 | `app/page.tsx` má 4 910 řádků. Pro každou změnu se ukládá společný stav projektů do jednoho záznamu. Velké účty mohou zvýšit cenu zápisu. |
| AI a připravenost pro každodenní tvorbu | 5 | Cesty a chyby mají testy, ověřených živých generování je nula. Kvalita modelů zůstává bez známky. |

### Co zbývá před předáním

1. **P1 — živá práce s AI.** Na samostatném profilu s oficiálně připojenou bezplatnou službou ověřit cenu, generaci kliniky, změnu po schválení a pokračování po restartu. Neslibovat výsledek na úrovni komerčního webu podle testovacích dat.
2. **P1 — počítač příjemce.** Před aktualizací exportovat zálohu. Prověřit původ instalátoru, varování Windows, obnovu zálohy a lokální práci na konkrétním stroji. Ověřit i správu skutečného klíče, pokud ji příjemce použije. Pro širší distribuci získat podpis vydavatele.
3. **P1 — měření v delším běhu.** Zopakovat pomalejší chat na několika nezávislých bězích. Změřit několikahodinové používání s větším objemem dat a skutečnou paměťovou zátěží. Teprve podle výsledků měnit ukládání.
4. **P2 — srozumitelnost a údržba.** Ověřit první průchod s netechnickým uživatelem. Menší logické části pracovní plochy oddělovat jen s navazujícími testy. Hromadný přepis by před předáním zvyšoval riziko.

**Závěr.** Technické ověření místní práce podporuje předběžné vydání pro Windows. Před předáním jako hotového AI dárku doporučuji splnit první dva body.
