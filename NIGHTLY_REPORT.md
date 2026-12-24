# Kontroly 4.1 · 24. 12. 2026

124 testů v osmi souborech a 96 scénářů Chromium prošlo. Místní llama.cpp skutečně vrátil obsah pro obě řady A–E. Dvě odpovědi 1,5B byly useknuté. Větší 7B vytvořil dvě nejednoznačné náhrady, po předání přesných řádků obě vyšly. Skutečné přerušení a nová odpověď v chatu prošly. Přepnutí cloudové služby po dosažení limitu je simulované. Windows zachoval profil RC4. [Výsledky](VIBEDESK_4.1_REPORT.md)

---

# VibeDesk 4.0 · nezávislé ověření RC4

Node 24, 119/119 testů a 92/92 scénářů Chromium. Pět úloh, 50 simulovaných odpovědí, 100 zpráv, 100 souborů a 100 přepnutí projektů. Prošly také testovací streamy, pád vykreslovacího procesu, lokální HTTPS a kontrola limitů. Horší odezva chatu a chybějící výsledky živé AI zůstávají otevřené. Vydané RC3 a sestavení RC4 prošly na skutečných Windows runnerech. [Závěrečný report](FINAL_AUDIT_REPORT.md)

# VibeDesk 4.0 · kontrola kandidáta

Na Node 24 prošly Vitest 109/109, Chromium 87/87, lint, typecheck, build, audity závislostí i místní HTTPS kontrola. Chromium ověřilo izolaci projektů dvou Google účtů a testovaný přihlašovací tok používá mockovanou autorizaci. Nativní Linux prošel otevřením složky, interaktivním náhledem a obnovou po restartu mimo repozitář. Windows runner ověřil instalátor a nativní restart a artefakty prošly bezpečnostním auditem i kontrolou SHA-256. [Report 4.0](VIBEDESK_4.0_REPORT.md)

# VibeDesk 3.3 · kontrola kandidáta

Na produkčním buildu prošly všechny prohlížečové scénáře včetně automatického přepnutí v chatu a Agent Deep Work, zachování kontextu, schválení návrhu, mobilní navigace a práce s klíči. První regresní běh odhalil příliš široké pozastavení po 429 bez `Retry-After`. Oprava zachovává volbu alternativního modelu téhož poskytovatele. Integrační a prohlížečové testy používají simulované odpovědi. [Report 3.3](VIBEDESK_3.3_REPORT.md)

# VibeDesk 3.2 · kontrola kandidáta

Závěrečný audit doplnil prohlížečové regrese pro zálohu, katalog modelů, importy, přerušení streamu, exporty, mobilní průchod a izolovaný náhled. Měření načtení, opravy a hranice nasazení jsou ve [zprávě 3.2](VIBEDESK_3.2_AUDIT.md).

# VibeDesk 3.1 · kontrola kandidáta

Deep Work po výslovném spuštění zkontroluje rozpracovaný návrh v prohlížeči a zkouší omezenou opravu podle zjištěného výsledku. Funkční testy mohou vybrat podstránku, měřit její přetékání nebo porovnat vykreslený CSS styl. Výsledky regresí a srovnání verzí uvádí [stav vývoje](DEVELOPMENT_STATUS.md).

# VibeDesk 3.0 · kontrola kandidáta

Větev `release/v3.0-christmas` přidává výběr úryvků pro více souborů, přísnější ochranu FREE ONLY, obrázky při importu a exportu ZIP a automatické spuštění běžných návrhů webu v izolaci. Výsledky regresí, místního HTTPS průchodu a zbývající závislosti uvádí [stav vývoje](DEVELOPMENT_STATUS.md).

# VibeDesk 2.3 · kontrola integrace

Merge `0079277` má oba rodiče; vyřešeny konflikty v API, package.json a project-plan.ts. Node 24, npm ci, lint, typecheck, build, 88 jednotkových a 64 prohlížečových testů prošlo. Audit 0 známých zranitelností. První start systémového prohlížeče nebyl možný; celý opakovaný běh na Chromiu 158 prošel. AI v regresních testech je simulovaná, živé testování a nasazení čeká. [Report 2.3](VIBEDESK_2.3_REPORT.md).

# VibeDesk 2.1 · integrační ověření

Dva rodiče merge `df71fa8` zachovávají práci VibeDesku 2.1 i Claude `1bd9bdf`. Studio Pramen prošlo deseti následnými zadáními. V prohlížeči se ověřila nová položka ceníku, překlad nové karty týmu a obnova zdrojů po změně. Překlad hlavní navigace a potvrzení kontaktního formuláře zůstávají nedokončené. [Report 2.1](VIBEDESK_2.1_REPORT.md)

# VibeDesk 2.0 · kontrola kandidáta

Produkční build `2.0.0-rc.1` z `bd13bd5` běží v soukromém Preview. Jednotkové testy 64/64, prohlížečové testy 59/59 a opakovaná regrese náhledu po undo 25/25. Simulovaný dlouhý stream prošel přes reload po 64,5 s. Produkční API ověřilo přihlášení, ochranu původu a blokaci placeného modelu. Skutečné živé generování zastavil limit OpenRouteru HTTP 429. [Report 2.0](VIBEDESK_2.0_REPORT.md)

# VibeDesk 1.7 · kontrola kandidáta

Sjednocení UI, návrhy vícesouborových změn, izolované přetestování a stav ověření jsou v [reportu 1.7](VIBEDESK_1.7_REPORT.md).

# VibeDesk 1.6 · kontrola kandidáta

Stav větve `release/v1.6-intelligent-workspace`, živé průchody, místní benchmark indexu a výsledky regresí uvádí [report](VIBEDESK_1.6_REPORT.md).

# VibeDesk 1.5 · kontrola kandidáta

Na větvi `release/v1.5-project-engine` prošla čistá instalace, lint, typecheck, produkční build, 50 jednotkových a 45 prohlížečových testů. Audit produkčních závislostí našel 0 známých zranitelností. Živé průchody Project Studio, Business Workspace a dokumentace, jednotlivá selhání a omezení jsou v [reportu](VIBEDESK_1.5_REPORT.md).

# VibeDesk 1.2 Pro • zpráva o vývoji a ověření

Historický stav před 1.3.1. Aktuální výsledky ověření jsou v [reportu kandidáta 1.4](VIBEDESK_1.4_REPORT.md).

Náhled závisí na životnosti cloudového prostředí a vyžaduje přihlášení. Projekt nebyl veřejně nasazen. Na úvod doporučuji **Nástroje Pro → Vyzkoušet ukázkový projekt → Aplikace → Výdaje → Náhled**. Ukázka má vlastní data.

## Výchozí stav a výsledek

Verze 1.1 byla začleněna. Na začátku byla v Git větev feature/christmas s verzí 1.1.1 v revizi 3715894. Obsahovala editor, více souborů, návrhy změn, obnovení přerušeného streamu a uložení z chatu na novou větev. Předchozí stav hlásil 18 testů Vitest a 22 Playwright. Verze 1.2.0 na ně navazuje v původním projektu. Jde o osobní instalaci se serverovou branou a lokálními daty.

| Kontrola | Výsledek |
|---|---|
| Čistá instalace a lint | Node 24, npm ci, npm run lint prošly |
| TypeScript | npm run typecheck prošel |
| Vitest včetně serverových tras | 25 z 25 |
| Produkční sestavení | npm run build prošel v izolované kopii i v pracovním projektu |
| Chromium | 28 z 28 za 59,6 s |
| Dodatečné opakování | 9 z 9 pro sandbox, Business Workspace a vizuální koncept |
| Zátěž prvního kliknutí | 32 z 32 otevření a výpočtů bez čekání v testu |
| Závislosti | npm audit hlásil 0 známých zranitelností |
| Stav běžícího serveru | Domovská stránka 200, bez relace chat i repozitáře 401, přihlášení 200 |

## Co přibylo

**Služby a výběr modelu.** Nová serverová vrstva providers.ts popisuje OpenRouter, Gemini, Groq, Cerebras, NVIDIA NIM, Ollama, OpenAI a vlastní kompatibilní službu. Každá má samostatnou konfiguraci, katalog a test připojení. Chat používá společnou cestu pro SSE. FREE ONLY je výchozí. Auto, Fast, Balanced, Deep Thinking, Coding, Documents, Data Analysis a Vision řadí modely v aktivní službě podle dostupných údajů, účelu, ceny a historie. Manual ponechá volbu na uživateli. Při chybě lze vyžádat bezplatnou alternativu. Obrázek pro OpenRouter Vision se po souhlasu posílá jednou.

**Spotřeba a kontext.** Přehledy za 24 hodin, 7 a 30 dní seskupují požadavky, tokeny, čas, dostupnou cenu, odhad a chyby podle projektu, modelu a služby. Neznámé údaje nejsou doplněny smyšlenými hodnotami. Limit USD blokuje potenciálně placené dotazy. Místní index vyhledává v úryvcích importovaných souborů. Kontext ukazuje výběr, souhrn, instrukce, historii a odhad. Paměť projektu má oddíly pro rozhodnutí, chyby, požadavky a architekturu. Zdroje u odpovědi lze otevřít. Jde o seznam poskytnutých podkladů, nikoli ověřené citace jednotlivých tvrzení.

**Agent Studio.** Schéma studio.ts rozšiřuje každou položku projektu o nastavení práce, úkoly, statistiky a další lokální stav. ASK, PLAN a REVIEW neaplikují změny. EDIT, AGENT a DEBUG používají kontrolu návrhů. Agent připraví až pět kroků. Úkoly mají prioritu, závislost, záznamy o běhu a spotřebě, odkaz na chat a poslední bod obnovy. Každý krok spouští uživatel. Zavření karty přeruší běh. Body obnovy sdílejí shodné verze objektů a umožňují diff, přejmenování, export a návrat celého obsahu, položky či souboru. Před návratem se ukládá současná verze.

**Vývoj.** Studio kódu rozšiřuje strom a záložky o hromadné nahrazení, formátování, kontrolu syntaxe, závislostí a běhových chyb. Visual Edit vybírá prvky přes omezené zprávy rámce a připojuje úryvky souvisejících souborů. Auto Debug umí po potvrzení vyžádat jeden návrh. Diff i schválení zůstávají povinné. HTML, CSS a JavaScript běží v sandboxu. JSX, TSX, TypeScript a serverové soubory lze upravit a exportovat, plný build ani terminál v náhledu nejsou.

**Nástroje.** GitHub umožňuje porovnat větve, otevřít kontroly CI, převést issue na úkol, připravit review a návrh textu změny. Přímý pokyn v EDIT otevře výběr souborů a schválení nové větve. Vercel má adaptér pro statické Preview, výběr existujícího projektu, stav, logy a přípravu analýzy. Průzkum používá jen českou Wikipedii. Přidány byly vlastní profily asistentů, osm výchozích rolí, knihovna promptů, rozšířená paleta Ctrl+K, nová úvodní plocha, přehled nedávné práce a označená ukázka.

**Office.** Dokumenty mají obsah, nahrazování, textové poznámky a vizuální koncept oddělený od zdroje. U tabulek je zvýraznění záporných hodnot a záloha před hromadnými změnami. Grafy zůstávají propojené s listem. Prezentace se ukládají jako dokument s oddělovači snímků, mají editovatelný obsah, pořadí, tři motivy, prezentování, výběr snímku pro AI a export textu a tabulek do PPTX.

## Živá ověření a zaznamenané chyby

1. **OpenRouter.** Veřejný katalog sám neověřoval klíč. Nový test ověřil i přihlášený endpoint klíče, klient obdržel pouze počty. V době poslední kontroly bylo v normalizovaném katalogu 390 položek, z toho 15 splnilo cenový filtr. Dostupnost se mění.
2. **Nemotron 3.5 Super VL (free).** První pokus o úpravu narazil na neplatný cíl nebo revizi. VibeDesk změnu zablokoval. Po explicitním zopakování povolených cílů v zadání prošlo vytvoření HTML (14,120 s) i úprava index.html (4,375 s). V Chromiu se po obou přijetích a obnovení uložila změna. Tlačítka Start a následně Spustit přešla po kliknutí na Hotovo. V testu přes lokální přihlášený server se do prohlížeče předávala celá odpověď najednou. Časování SSE bylo měřeno samostatně.
3. **Dlouhé generování.** Kontrolní běh před aktualizací trval 95,151 s. Nový přímý běh přes server s bezplatným Nemotron 3 Ultra získal HTTP 200 po 539 ms, skončil po 176,008 s stavem stop/stop a vrátil tři uzavřené bloky, 9 172 výstupních tokenů včetně 306 uvažování a cenu 0 USD. Historické ukončení na 8 192 tokenech bylo limitem výstupu. Univerzální přerušení po 60 s nebylo prokázáno. Test přes externí přihlášený portál včetně uspání zbývá.
4. **Auto Debug nad výstupem Ultra.** Při přehrání nových tří souborů v Chromiu se po zadání částky objevila výjimka dateStr.substring. První živá oprava Super VL potlačila výjimku, ale nerozlišila měsíce. Při druhém cíleném testu model opravil mapování transakcí na jejich datum. Po přijetí změny v testovacím projektu dal příjem 2 300 a výdaje 125 a 75 ve dvou měsících zůstatek 2 100 Kč a průměr výdajů 100 Kč. Panel ukázal nulu problémů a test nezachytil výjimky. Samotné vymizení chyby by chybný výpočet neodhalilo.
5. **Wikipedie.** Po povolení RESEARCH_ENABLED jen v soukromém nastavení vrátil dotaz Praha přes trasu aplikace pět výsledků a načtený úvod 2 397 znaků. Ve výchozí instalační šabloně je služba vypnutá.

Všechna měřená živá volání modelů vykázala 0 USD. Žádný placený režim nebyl použit.

## Integrace s řízenými daty

Business Workspace vznikl z ukázkové šablony. Chromium ověřilo cílenou náhradu odstavce v podnikatelském plánu, vzorec s výsledkem 25 000, graf, tři soubory výdajové aplikace, interakci v náhledu, výběr a přejmenování tlačítka, zachycení vyvolané chyby, návrh a přijetí opravy, další výpočet, bod obnovy a návrat k původnímu tlačítku. Pokyn v chatu připravil tři soubory pro GitHub. Po obnovení stránky se zachoval projekt i změna dokumentu. Test ověřil stažení DOCX, XLSX, ZIP a PPTX. Obsah a sazba všech exportů v nativním Office nebyly ověřeny. V tomto scénáři jsou odpovědi AI a GitHubu simulované.

Další testy pokryly přerušený stream, částečné bloky, zastavení, chybná data, zálohy, starší IndexedDB, konflikt karet, simulaci plného úložiště, oprávnění ASK, denní limit, přepnutí modelu po selhání, obrázek Vision, agentní plán a frontu po reloadu. Pomalá simulace trvala 180,132 s a prošla včetně interakce po obnovení. Záznamy starších modelových výstupů se znovu přehrály pro kapitoly a finance. Kontrola vzhledu pokryla světlé a tmavé prostředí od 390 do 2 560 px.

## Opravy a bezpečnostní hranice

- Společný parser kontroluje nečekané odpovědi včetně opožděné chyby po otevření SSE. Obnova kontroluje vnořené přílohy. Alternativní model vynechá předchozí selhání. Projekt má vlastní volbu modelu. Návrat z DEBUG do EDIT již neblokuje pokyn GitHubu.
- První kliknutí někdy převzal rodičovský iframe. Při otevření se načte aktuální zdroj a krátká ochrana vstupu po load umožní vykreslení. Nezměnilo se sandboxové oprávnění allow-scripts. Vizuální koncept přežije reload bez ztráty zdroje. Motiv snímků zůstane uložený.
- Aktualizace image-size opravila nález auditu u závislosti PPTX. Kontrola aktivních tajemství neukázala shodu v klientských skriptech ani zdrojových revizích. Záloha aplikace neobsahuje skutečný .env.local ani místní profil prohlížeče.
- Bez živého ověření zůstávají přímé služby mimo OpenRouter, obrazový vstup u živého modelu, GitHub včetně CI a Vercel. GitHub konektor pro Krystof570/vibedesk vrátil 404, server neměl token pro GitHub. Nebyl vytvořen vzdálený commit ani PR. Vercel a GitHub byly prověřeny jen v testovacích scénářích s náhradou API.
- Zbývají limity celé databáze v jednom záznamu, schopností modelů, vícenásobných závislostí, obrázků a grafů v PPTX, složitých formátů Office a přesného určení zdroje běhové chyby. Podrobnosti jsou v KNOWN_ISSUES.md.

## Commity této aktualizace před uzavřením zprávy

| Revize | Obsah |
|---|---|
| 498567b | Poskytovatelé, směrování, spotřeba a projektový stav |
| cb7ac15 | Vizuální výběr, diagnostika a editovatelné prezentace |
| 14fd8ab | Agent, kontext, obnova, GitHub, Průzkum a Vercel |
| 6d9b9b3 | Formátování modulů a testů |
| 378e890 | Validace obnovy, výběr modelu, DEBUG a alternativa po chybě |
| 8cb5890 | Ověření připojení a jednorázová příloha Vision |
| 5e7eaa1 | Vizuální koncepty, motivy, hromadné změny a načtení náhledu |
| 835913a | Ochrana vstupu po otevření izolovaného rámce |
| 32074e4 | Návody, bezpečnost, výsledky a navazující práce |

## Následující kroky

1. Na odděleném profilu změř přihlášený portál při dlouhém SSE a probuzení. Následně rozděl velké záznamy podle projektu s kontrolou migrace.
2. Přidej kontrolu cyklů závislostí, přesnější výběr kontextu dalšího kroku a test věcné správnosti oprav.
3. Po získání oprávnění otestuj soukromou větev a volitelný PR, až pak další poskytovatele a chráněný testovací projekt Vercel. Zachovej FREE ONLY a schvalování externích změn.
4. Doplň média, grafy a rozvržení prezentací. Před další verzí zopakuj kontrolní sadu v TESTING.md.

## Snímky z běžící aplikace

Plný archiv PNG (soukromý odkaz vynechán) zahrnuje běžící editory, agenta, oba motivy, testovací GitHub, živý test Start a Spustit i přehrání Ultra s diagnostikou. Snímky používají zkušební data.

![Přehled obrazovek VibeDesk 1.2 Pro](docs/vibedesk-12.jpg)
