# Ověření 4.1.0-rc.1 · 24. 12. 2026

Node 24.22.3 po npm ci. Spusť npm run lint, npm run typecheck, npm test, npm run build a npm run test:e2e. Výsledek 124/124 a 96/96 v Chromiu rozdělených na 92 původních včetně pro.spec.ts a čtyři nové scénáře connectivity.spec.ts. Oba npm audit bez známých zranitelností. Další ověření nativní komunikace na Linuxu přes `node checks/codex-process41.mjs` spouští vlastní simulaci programu v dočasné složce.

Živý test bez účtu spouští [workflow](.github/workflows/ai-local.yml) ve větvi 4.1. Značka [local-ai] v předmětu commitu aktivuje A–E, [recovery] zkouší užší výběr, zastavení a opětovné odeslání v Chromiu. Vyžaduje čistý Linux s Chrome, místo pro váhy, přístup ke GitHubu a Hugging Face a volné porty 11435 a 3084. 1,5B používal revizi 24991cf. 7B a opravy jsou popsány v [reportu](VIBEDESK_4.1_REPORT.md).

Pro kontrolu zaznamenaných výstupů spusť po sestavení `npm start -- --hostname 127.0.0.1 --port 3062`. V samostatném terminálu spusť následující příkazy. První dva přehrají nedůvěryhodný obsah pouze v izolovaném náhledu stránky. Třetí měří simulovanou zátěž.

```sh
node checks/replay41.mjs docs/v4.1/qwen-7b
node checks/edits41.mjs docs/v4.1/qwen-7b docs/v4.1/opravy
node checks/final-load.mjs
```

---

# Závěrečný audit 4.0.0-rc.4

Ověřeno na Node 24 a po čisté instalaci přes `npm ci`. Používej izolovanou kopii bez soukromých klíčů a čerstvé profily. Testy API modelů pracují s připravenými odpověďmi. [Výsledky, rizika a screenshoty](FINAL_AUDIT_REPORT.md)

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm audit
npm audit --omit=dev
```

Zvlášť lze spustit `npm run test:e2e -- final-audit.spec.ts reliability.spec.ts desktop-download.spec.ts pro.spec.ts`. Kontroluje se mimo jiné chyba zápisu, obnova úloh, ZIP, místní režim se snímky a přístup k oběma odkazům pouhým svislým posouváním stránky. Při srovnání verzí spusť každý build zvlášť na portu 3062 přes `npm start -- --hostname 127.0.0.1 --port 3062`. V druhém terminálu v kořeni kandidáta spusť postupně následující příkazy.

```sh
node checks/v3.2-load.mjs http://127.0.0.1:3062
node checks/final-load.mjs
node checks/final-idle.mjs
AUDIT_CLINIC=/tmp/vibedesk-qa.zip node checks/final-workflows.mjs
node checks/studio-pramen.mjs /tmp/vibedesk-qa.zip
```

Proměnná `AUDIT_SHOTS` je volitelný adresář snímků. `final-workflows.mjs` připraví kopii kliniky v paměti, otestuje CRM, finance, dokument a revizi 100 souborů, poté úmyslně ukončí testovací kartu Chromium. Původní ZIPy kliniky jsou historické výsledky, jejich samostatné hodnocení má 0/3.

Samostatné skripty `node checks/final-local.mjs` a `STREAM_TEST_DURATIONS=60,180,300 node checks/relay-duration.mjs` spouštěj postupně na volných místních portech. První spouští server na portu 3069 a simulátory na 11434 a 1234. Druhý používá porty 3039 a 11434. Při běžící Ollamě nebo LM Studiu použij jiné čisté prostředí. Pro desetiminutový test klienta s běžícím webem na portu 3062 použij `STREAM_TEST_SITE=http://127.0.0.1:3062 STREAM_TEST_SECONDS=600 node checks/slow.mjs`.

Windows testy spouští GitHub Actions na dočasném runneru. Sestavení z tagu porovnává připravený balík s posledním zveřejněným instalátorem podle manifestu platného v okamžiku tagování. Změna manifestu na auditní větvi spouští nové stažení veřejných souborů včetně kontroly velikosti, SHA-256, ochrany neuloženého konceptu, trezoru a odinstalace. Historie a balík se kontrolují přes Gitleaks s redakcí. Výsledek `npm audit` je závislý na okamžiku dotazu.

# Ověření vánočního kandidáta

## Stabilita a výkon ve 3.2

V sestavené kopii spusť `npm run test:e2e -- final-polish.spec.ts`. Sada pokrývá odpojené API, obnovu stejného projektu, opožděný katalog, chybné události modelu, poškozené soubory, opakovaný export, mobilní průchod i ochranu náhledu. Externí modely v těchto testech zastupují simulované odpovědi.

Pro srovnání načtení spusť dva samostatné produkční buildy s čistými profily Chromium, přednostně jeden po druhém na stejném portu. Výchozí verze je `4e4eed6`. Na obou zvol stejný prohlížeč a z kořene kandidáta použij `node checks/v3.2-load.mjs http://127.0.0.1:3062`. Volitelná proměnná `VIBEDESK_LOAD_SHOT` uloží snímek desktopu a mobilu. Výsledky a rozsah auditu jsou ve [zprávě 3.2](VIBEDESK_3.2_AUDIT.md).

## Stejné scénáře na 3.0 a 3.1

Připrav dvě izolované sestavené kopie s Node 24, `npm ci` a `npm run build`. Výchozí verze 3.0 je commit `167a592`. V kořeni kandidáta spusť

```sh
node checks/v3.1-benchmark.mjs /cesta/k/sestavene-kopii-3.0
```

Skript spustí sedm stejných scénářů v Chromium za sebou na portu 3049. Používá místní projekty nebo simulovaná volání modelu. Výstup JSON obsahuje výsledky obou verzí a tam, kde to test zveřejňuje, velikosti odeslaných vstupů a další měření. Doba jednoho běhu závisí na zatížení stroje.

Nový scénář pro 3.1 zvlášť ověřuje dohledání souboru při plánu, automatickou opravu numerické chyby na podstránce a opakovaný test při 375 px. Také porovnává výsledek s původním kódem a po obnovení čeká na schválení.

```sh
npm run test:e2e -- unified-workspace.spec.ts -g 'inspects one extra file'
```

## Živý benchmark Studio Pramen

Spusť sestavený VibeDesk v čistém prohlížečovém profilu. Připoj poskytovatele s ověřeným bezplatným modelem a zkontroluj **FREE ONLY**. Importuj ZIP `docs/v2.1/studio-pramen/po-benchmarku.zip` jako nový projekt. Pro srovnání spusť prohlížečové kontroly nad původním ZIPem příkazem `node checks/studio-pramen.mjs`.

V chatu použij postupně tři zadání. Zkontroluj diff před každým přijetím.

1. „Oprav přepínání češtiny a angličtiny. V angličtině použij v navigaci Contact a v kontaktním formuláři Message. Jazyk zachovej při přechodu na kontakt, umožni návrat do češtiny a zachovej funkční mobilní menu.“
2. „Po platném vyplnění kontaktního formuláře zobraz viditelnou zprávu začínající Děkujeme v češtině a odpovídající potvrzení v angličtině. Zachovej očekávané chování formuláře včetně validace. Formulář má být pouze místní ukázka bez odesílání dat.“
3. „Na úvodní stránce nastav hlavní sekci `.hero` jednolité pozadí #106867 bez obrázku. Zachovej čitelnost textu, mobilní rozložení a obsah ostatních stránek.“

Před třetím zadáním vrať přepínač na češtinu. Po úpravách vyexportuj projekt do ZIPu a spusť `node checks/studio-pramen.mjs cesta-k-upravenemu-projektu.zip`. Skript ověřuje funkci v Chromium při šířce 390 px a blokuje externí síťové požadavky. Anglické potvrzení formuláře a vizuální čitelnost ověř také ručně. Zaznamenej revizi, model, spotřebu, účtovanou cenu a výsledek každé úpravy. Při 429 zaznamenej čekací lhůtu a ulož rozpracovaný projekt. Prohlížečové kontroly uloženého ZIPu samy nevolají AI.

# Ověření VibeDesku 2.1

`real-intelligence.spec.ts` ověřuje souhlas k Vision, izolaci, cílený diff, české zadání začínající názvem souboru a výsledek v reálném náhledu. `desk.spec.ts` ověřuje zachování iframe při maximalizaci. Živé scénáře poskytují `checks/model-quality-live.mjs` a `checks/engine-live.mjs D`. Uložený výsledek bez dalších volání modelu kontroluje `checks/clinic-audit.mjs`. [Report 2.1](VIBEDESK_2.1_REPORT.md)

# Ověření

## VibeDesk 2.0 · Advanced Intelligence

- Release `2.0.0-rc.1` prošel čistou instalací závislostí, lintem, typecheckem a produkčním buildem. `npm run test` 64/64 a `npm run test:e2e` 59/59. `npm audit --omit=dev` ohlásilo 0 zranitelností.
- `advanced-workspace.spec.ts` pokrývá rozpočet Deep Work, paměť po 30 výměnách, cílenou konverzační změnu a místní undo, vícestránkový náhled, výslovně schválené odeslání dvou snímků v jednom požadavku a pokračování s jiným povoleným poskytovatelem. Modelové odpovědi jsou simulované a akce a testy v prohlížeči skutečné.
- Opakování náhledu `npm run test:e2e -- professional.spec.ts -g 'invalid inline' --repeat-each=25 --workers=2` prošlo 25/25. Samostatná kontrola 60sekundového simulovaného streamu přes reload prošla s celkovým časem 64,5 s.
- `node checks/context-comparison.mjs http://127.0.0.1:3000 http://127.0.0.1:3068` porovnává v Chromium lokální sestavení verze 1.7 a 2.0 se stejnými 30 simulovanými odpověďmi. Nahraď adresy podle skutečných portů obou sestavení. Skript nepoužívá živou inferenci.
- Živý OpenRouter ověřil katalog a chybovou odpověď při vyčerpání denní bezplatné kvóty. Pokrytí živého generování a dostupných poskytovatelů je v release reportu. [Report 2.0](VIBEDESK_2.0_REPORT.md)

## VibeDesk 1.4

Úplný přehled výsledků a scénářů je v [VIBEDESK_1.4_REPORT.md](VIBEDESK_1.4_REPORT.md).

- `npm run test` kontroluje skutečný rozsah ukotvené náhrady, cílový soubor, revizi, atomické změny a omezená data náhledu.
- `npx playwright test professional.spec.ts pro.spec.ts release.spec.ts github.spec.ts reliability.spec.ts` ověří mimo jiné deset potvrzených přesných náhrad bez AI, náhradní model po 503 a 429, kontrolu DOM, obnovu hodnot po restartu a izolaci od profilu prohlížeče.
- Pro desetiminutovou zkoušku spusť čistý sestavený server na `127.0.0.1:3044` a v druhém terminálu `SOAK_SECONDS=600 node checks/release-soak.mjs`. Zkouška přerušuje stream reloadem, sleduje počet AI požadavků a otestuje pokračování a kliknutí ve výsledku.
- Ve zkoušce živých přesných úprav odešli pro bezplatný model tři krátké syntetické výběry jako HTML, CSS a JavaScript. Ověř celý výstup proti očekávanému zdroji, především id, revizi, soubor a nezměněný okolní text. Při výpadku zapiš skutečný HTTP stav a ukonči daný běh. Simulované chyby a živé výsledky zapisuj odděleně.

Pro opakování tří syntetických scénářů pro dostupné bezplatné modely Nemotron spusť vlastní přihlášený VibeDesk na loopbacku. Potom v kořeni projektu použij následující příkazy. Pokud server běží na jiném lokálním portu, nastav `VIBEDESK_TEST_SITE`.

```sh
npx --no-install esbuild checks/live-edits.ts --bundle --platform=node --format=esm --outfile=test-results/live-edits.mjs
node --env-file=.env.local test-results/live-edits.mjs
```

Na čisté kopii s Node 24 spusť v kořeni projektu

```sh
npm ci
npx playwright install chromium
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
npm audit --omit=dev
```

Playwright použije systémové /usr/bin/chromium, pokud existuje. Testy startují sestavenou aplikaci na 127.0.0.1:3044 nebo použijí již běžící server. Před testy vypni vlastní server s klíči. Použij izolovanou kopii bez .env.local a bez DESK_PASSWORD, DESK_ORIGIN, GITHUB_DESK_TOKEN a OPENROUTER_API_KEY. Testovací profily začínají prázdné.

## Rozsah

- Vitest ověřuje přepočty, cykly, cenovou kontrolu, neplatné revize, cílenou náhradu, vytváření dat a grafu, filtr cest, izolaci změn kódu a částečnou validaci zálohy. Serverové testy používají NextRequest a nahrazují vzdálený fetch. Kontrolují odmítnutí nepřihlášeného uživatele a cizího původu, blokování placené volby, chybu 429, načtení dat GitHubu, schválení a pořadí požadavků pro commit, větev a PR.
- Chromium ověřuje místní ukládání, projekty, zálohu, Word, PDF, CSV, XLSX, přepočet a graf, HTML sandbox, mobilní přepnutí, Markdown a návrhy změn. PDF vzniká přes prohlížečové tiskové rozhraní Playwrightu. Systémový dialog uživatele test neobsluhuje. Pro AI scénáře Playwright vrací simulované události SSE.
- Samostatně zkontroluj, že sestavený klient neobsahuje skutečné hodnoty prostředí ani odkazy na serverové proměnné. Do logů nepiš hodnoty. V ostrém prostředí nepoužívej testovací klíče.

## Ruční integrační kontrola před vydáním

1. Spusť místní server se silným heslem. Ověř zamítnutí chybného hesla, přihlášení a odhlášení. Bez cookie musí chat a repozitáře vrátit 401. Požadavek s cizím Origin musí vrátit 403.
2. S vlastním omezeným klíčem vyber bezplatný model. Ověř stream, zastavení, přepnutí modelu, historii, hlášení limitů, zobrazené tokeny a skutečné náklady u poskytovatele. Nikdy nezapínej placené požadavky pro test.
3. Požádej o rozpočet s výpočtem, graf, HTML aplikaci a úpravu jediného odstavce. Před schválením ověř původní data. Mezi návrhem a potvrzením změň zdroj a ověř konflikt. Potom zkus přijetí, odmítnutí a obnovení verze.
4. Na výslovně schváleném testovacím repozitáři s neprázdnou hlavní větví načti dvě různé větve a soubory. Změň jeden soubor, porovnej ho a ověř, že před potvrzením neproběhl zápis. Vytvoř pracovní větev s PR. Porovnej SHA hlavní větve před a po. Neslučuj. Zkus neplatný token i odmítnutí při změně základní revize.
5. Ověř obnovu na čistém profilu a odmítnutí chybné verze zálohy. U nasazení zkontroluj HTTPS, záhlaví, Secure cookie a limity na více instancích.

## Opakování kontroly 1.1

Po běžné sadě spusť v izolované kopii bez klíčů v jednom terminálu `npm start -- --hostname 127.0.0.1 --port 3044`. Ve druhém spusť `node checks/slow.mjs` a `node checks/replay.mjs`. První test čeká přes 180 sekund. FAST=1 slouží pouze k ladění. Test vytváří místní HTTP bránu, která simuluje OpenRouter i API, a kontroluje klienta, uložení a kliknutí po reloadu. Produkční časový limit brány tím nelze změřit.

Druhý test používá textové výstupy skutečných volání zdarma uložené v checks/fixtures. Při přehrání se přizpůsobí ID, revize a cesta právě otevřeného cíle. Vzdálená služba se podruhé nevolá. Kód běží jen v sandboxu Chromium. Kapitoly se exportují do test-results. Proměnná SHOTS vybírá adresář pro snímky v obou prohlížečových sadách. GitHub s označením simulace používá umělý repozitář demo/finance.

Pro nový živý test použij oddělený profil, soukromé HTTPS a pouze bezplatný model. Porovnej HTTP stav, čas prvních hlaviček, poslední událost, oba důvody ukončení a spotřebu s AUDIT_REPORT.md. Pro ověření proxy musí přenos projít přihlášeným portálem. Klíče, cookies ani obsah vlastních dat do protokolu nepatří.

## GitHub z chatu v 1.1.1

github.spec.ts pokrývá pokyn pro otevřený dokument bez použití AI i přijetí vygenerovaného HTML. Ověřuje připojení v panelu, výběr souborů, zrušení, jediný potvrzený zápis a odkaz v chatu. GitHub a model jsou zde simulované. Vitest kontroluje oddělení relací, odpojení i odmítnutí nepřihlášeného uživatele. K živému testu použij výhradně vlastní neprázdný testovací repozitář a ověř, že se po zápisu nezměnilo SHA výchozí větve.

## 1.2 Pro

Pro čistý test rozbal zdrojový ZIP bez lokálních tajemství. Do testovacího procesu nepředávej žádné přihlašovací údaje. Postinstall při npm ci připravuje lokální PDF worker a export PPTX. Pro uložení snímků nastav proměnnou SHOTS na cestu k existujícímu soukromému adresáři.

- core.test.ts přidává autentizovaný test klíče, povolené adaptéry a ceny, výběr podle kontextu, převod krátké přílohy Vision, SSE Groq, pevný cíl Průzkumu, schválení statického deploye, migraci 1.1, rozbité reference a deduplikaci. Přístup k cizím API se simuluje.
- pro.spec.ts používá skutečný prohlížeč s řízenými odpověďmi AI a GitHubu. Ověřuje výběr modelu, plán, pokračování, ASK, limit dotazů, výpadek automaticky vybraného modelu a zachování zadání, jednorázovou přílohu Vision, obnovu vizuálního konceptu a praktický scénář. První řádek původního dokumentu je nadpis. Test očekává jeho zachování i po převodu.
- Business Workspace začíná vytvořením ukázkového projektu s dokumentem, vzorcem, grafem a třemi soubory. Kontroluj přesnou náhradu odstavce, stažení DOCX, PPTX, XLSX a ZIP, částku 45, přejmenování tlačítka pomocí Visual Edit, zachycení vyvolané chyby test-debug, jednorázový návrh DEBUG, přijetí a částku 88. Po obnovení bodu se tlačítko vrátí do původního stavu. Zkontroluj tři soubory připravené pro GitHub a zachování změny dokumentu po reloadu. Záměrná chyba je v tomto scénáři jediná očekávaná výjimka.
- Přídavná kontrola při změnách náhledu je `npx playwright test -g 'sandbox|Business Workspace' --repeat-each=3`. Ponech běžná kliknutí bez force, umělého spouštění události a bez uvolnění sandboxu. Při výpadku odliš událost kliknutí na rámec od kliknutí na prvek uvnitř.
- Živý test prováděj odděleně na bezplatném modelu. Požádej o operaci file pro index.html s tlačítkem Start, které po stisku ukáže Hotovo. Porovnej, přijmi, počkej na uložení, obnov stránku a klikni. Přes Kód → Do kontextu připoj index.html a požádej o nahrazení Start slovem Spustit. Znovu přijmi a po obnovení ověř funkci. Při cizím cíli nebo nesedící revizi nesmí dojít k zápisu. Živé účty se v CI nepoužívají.

## 1.3 Christmas Release

Dlouhý prohlížečový test spouštěj nad samostatným lokálním sestavením. Použij `STREAM_TEST_SECONDS=60 node checks/slow.mjs`, postupně také 180, 300 a 600. Proměnná STREAM_TEST_SITE může přesměrovat statické soubory na jiné keyless sestavení. Test simuluje API. Ověřuje i uložení, reload a skutečný klik v izolovaném rámci.

Pro ověření serverového přenosu `node checks/relay-duration.mjs` spustí produkční server na lokálním portu 3039 a řízený Ollama protějšek na 11434. Porty musí být volné. V režimu FAST=1 běží stejná struktura paketů rychleji. Výchozí test čeká deset skutečných minut. Během testů se neposílají uživatelská data.

Scénář release.spec.ts kontroluje dokument o více než 150 tisících znacích, přesný výběr, návrat, tabulku v exportu DOCX a obnovu JSON zálohy v jiném kontextu prohlížeče. pro.spec.ts kontroluje součásti DOCX, vzorec a český text v XLSX a pořadí a editovatelnou tabulku v PPTX včetně zpětného importu. Přídavný checks/replay.mjs vyžaduje keyless sestavení a čte zaznamenané modelové výstupy. Výsledný PDF lze číst pomocí pdftotext.

Při release zkontroluj manifest, lokální spouštěč, odpovědi 401 a 403, stav FREE ONLY, absence skutečných hodnot tajemství v klientských assetech a rozsah Git bundle.

## 1.3.1 Stability

- `npm run test` ověřuje nezměněný cíl a revizi při mazání, změnu viditelnosti GitHubu, omezení velikosti SSE, `Retry-After`, filtr skutečných serverových hodnot a bezpečnou zprávu při chybě před zahájením streamu i v jeho průběhu.
- `npx playwright test pro.spec.ts reliability.spec.ts github.spec.ts` pokrývá tvorbu, úpravu, potvrzené smazání a obnovu souboru, dvojklik na Odeslat, konflikt karet, přerušení a reload, opakování neúspěšného uložení a jediné zavíratelné hlášení. Externí odpovědi se v těchto scénářích simulují.
- `STREAM_TEST_DURATIONS=60,180 node checks/relay-duration.mjs` ověří místní produkční API se simulovaným poskytovatelem, včetně pravidelných intervalů a ukončení SSE. `FAST=1` zrychluje intervaly a neměří skutečnou délku přenosu.
- Živý OpenRouter ověř na testovacích datech podle scénáře 1.2 Pro. Na soukromém GitHub repozitáři s vlastním oprávněním ověř výpis repozitářů, větev, historii a obsah. Simulované vytvoření větve a pull requestu je součástí sady. Pro živý zápis z aplikace použij samostatný povolený testovací repozitář.

## 1.3.2 Release Candidate

- V `core.test.ts` jsou varianty strukturované chyby poskytovatele, zpoždění při SSE 429, neplatný GitHub token, bezpečnost názvu commitu a rozpočet dlouhé historie. `reliability.spec.ts` ověřuje, že čekání přežije reload a následný výpadek ponechá poslední koncept.
- V `github.spec.ts` najdeš průchod z připojení a výběru vedlejší větve přes import dvou souborů a cílenou AI úpravu až k diffu a potvrzení PR. Vitest kontroluje nové ref a rodiče commitu. GitHub a AI jsou zde simulované.
- `release.spec.ts` ověřuje cílenou úpravu velkého českého dokumentu a zachování všech bajtů 62 souborů v exportu skutečně uloženého projektu.
- Pro dlouhou relaci spusť v izolované kopii `npm start -- --hostname 127.0.0.1 --port 3044` a z druhého terminálu `node checks/release-soak.mjs`. Zkouška drží řízený stream 65 sekund, ověřuje jediné oznámení při opakovaných chybách, obnoví stránku uprostřed přenosu a prověří pokračování a kliknutí v náhledu. Přenos serveru samostatně měří `STREAM_TEST_DURATIONS=60,180 node checks/relay-duration.mjs`.
- Spouštěč a aktualizaci projdi podle checklistu v [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md). Přesný stav živého ověření uvádí [RELEASE_CANDIDATE_REPORT.md](RELEASE_CANDIDATE_REPORT.md).


## 1.5 · Projektový agent a opakovatelné testy

- `npm run test` zahrnuje závislosti, odmítnutí nesedícího rozsahu, přesný rozpočet směrování a obnovení zálohy s 18 z 36 souborů.
- `npm run test:e2e -- project-engine.spec.ts` používá simulovaný katalog a stream odpovědí. Kontroluje uložení před přerušením, reload, skutečné kliknutí v testovacím sandboxu ještě před schválením, opětovné otevření odmítnutého návrhu bez žádosti AI a izolaci vlastních testovacích dat.
- Živý benchmark spouštěj nad samostatným lokálním serverem s oprávněným bezplatným OpenRouterem. `node --env-file=/cesta/k/lokalni/.env.local checks/engine-live.mjs A` pracuje s fiktivním Project Studio, `B` se zakázkami a `C` s dokumentací. Před spuštěním nastav `ENGINE_SITE` na testovací lokální adresu, pokud se liší od `http://127.0.0.1:3068`. `ENGINE_MODEL` může vybrat jiný dostupný bezplatný model. Skript spouští produkční UI v dočasném kontextu Chromium a měří jen skutečné odpovědi. Při 429 neopakuj žádosti v době blokace. Scénáře nepoužívají GitHub ani stávající uživatelská data.

- Pro reprodukci konkrétní opravy B nastav `ENGINE_ZIP` na cestu k exportu s fiktivními daty. Skript `checks/engine-repair.mjs` ověřuje poruchu obnovení před opravou, skutečný revizní diff po AI návrhu a po potvrzení restart, cenu a obsah CSV. Skript očekává variantu B se dvěma instancemi správce zakázek.

## 1.6 · Index, kontext a existující projekty

- `npm run test` zahrnuje syntetický projekt s 55 soubory a přes 10 000 řádky, měří pracovní kontext a změnu jediného souboru. Podrobný výstup zobrazí `npx vitest run project-workspace.test.ts --reporter=verbose --disableConsoleIntercept`.
- `npm run test:e2e -- intelligent-workspace.spec.ts` používá skutečný prohlížeč a simulované AI odpovědi. Ověřuje přerušenou vícekrokovou editaci po reloadu, kontrolu návrhu v úzkém náhledu, opakování bez regenerace, následný diff, zápis a undo.
- Živý benchmark A se spouští s `ENGINE_ZIP` nastaveným na pracovní cestu pro fiktivní zdrojový export. Používá `node --env-file=/cesta/k/lokalni/.env.local checks/engine-live.mjs A` a stejný soukromý lokální produkční server jako průchod 1.5. Cena, tokeny a výsledek se čtou z běžící aplikace.
- `node --env-file=/cesta/k/lokalni/.env.local checks/intelligent-edit.mjs` ověřuje živý výběr kontextu a přesné změny ve dvou souborech z 54. Volitelný `ENGINE_REPAIR_ZIP` ukazuje na konkrétní fiktivní výstup Firemní Studio z měření, se kterým scénář reprodukuje popsané problémy integrace.

## 1.7 Unified Professional Edition

- `npm run test:e2e -- unified-workspace.spec.ts` ověřuje jeden revizně chráněný návrh s přidáním, přesunem, editací a odstraněním souboru. Zkouší aktualizované importy, samostatné potvrzení, skutečný výpočet v náhledu a návrat změn. Druhý případ vyvolá funkční selhání, navrhne jednu opravu a v izolaci znovu provede původní kontrolu. Model je simulovaný.
- `npm run test:e2e -- unified-benchmark.spec.ts` pokrývá import 53 souborů a 10 103 řádků, výběr kontextu, přidání modulu a návrat. Dlouhý dokument prochází deseti místními úpravami, historií a načtením skutečného DOCX. Test neplatného katalogu ověřuje, že chyba API neznefunkční dialog.
- Po sestavení spusť `node checks/unified-soak.mjs` bez jiného procesu na portu 3044. Na Linuxu měří RSS procesu a v reálném čase opakuje celou sadu včetně restartů. Výchozí délka je 60 minut. `VIBEDESK_E2E_PORT=3045` vybere jiný místní port.
- `UI_SITE=http://127.0.0.1:3069 node checks/unified-ui.mjs test-results/ui-1.7` pořídí snímky v obou motivech a pěti zadaných rozlišeních. `node checks/unified-chat.mjs` na stejné adrese ověří místní uložení 32 výměn, posouvání chatu a počet síťových požadavků. Oba skripty používají fiktivní data a simulovaného poskytovatele.
- Živý benchmark A pro 1.7 spouští `ENGINE_UNIFIED=1 node --env-file=/cesta/k/lokalni/.env.local checks/engine-live.mjs A`. Jeho rozšířené kontroly vyžadují skutečné chování zákazníků, zakázek, Kanbanu, filtrů, CSV, výpočtů, zálohování stavu a motivu. Výsledek bez dokončeného streamu eviduj jako nedokončený.

## Regrese poskytovatelů a relací ve verzi 3.3

`npm test` zahrnuje `multi-provider.test.ts`. Simulované odpovědi pokrývají přesný klíč a fakturaci Gemini, blokování Groq bez prokázaného tarifu, pokusy o použití placené trasy, oddělení relací, odpojení klíče, chybějící konec SSE, únik klíče přes více paketů, kvóty a omezení opakování.

`npm run test:e2e -- multi-provider.spec.ts` ověřuje v Chromium první spuštění na mobilu, práci s vlastním klíčem, výpadek všech tras a Deep Work s přepnutím uprostřed práce. Návrh webu skutečně projde mobilní funkční kontrolou, navigací i kliknutím po schválení. Odpovědi poskytovatelů jsou simulované. Živý test s klíčem zapni až na samostatném Preview s prokazatelně bezplatnou konfigurací podle [návodu k nasazení](DEPLOYMENT_GUIDE.md).

## Web a Desktop 4.0

`npm test` zahrnuje oddělení Google účtů, ověření OIDC podpisu, stavu a nonce, OpenRouter PKCE, nativní ochranu souborů a místních modelů i trezor s testovací náhradou systémového šifrování. `npm run test:e2e -- google-auth.spec.ts desktop-download.spec.ts` zkouší formulář, oddělené IndexedDB a přístup ke stránce stahování. Odpovědi cloudových API jsou simulované.

Workflow Windows sestavuje x64 artefakty na GitHubu, ověřuje obsah a nepřítomnost citlivých údajů, instaluje kandidáta a používá `desktop/smoke.mjs` k ověření nativního běhu. Artefakt lze připojit k odpovídajícímu draftu vydání až po úspěšném běhu. Ve skutečné relaci Google nastav OAuth klienta podle [návodu](GOOGLE_LOGIN_GUIDE.md).
