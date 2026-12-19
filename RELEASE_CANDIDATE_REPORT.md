# VibeDesk 1.3.2-rc.1

Kandidát vznikl z ověřeného `c0733c3` na `release/stability`. Změny jsou připravené pro samostatnou větev `release/v1.3.2-rc` soukromého repozitáře `Krystof570/vibedesk`. Windows 10 a 11 čekají na praktický checklist. Živý zápis z aplikace do GitHubu vyžaduje samostatný schválený testovací repozitář.

## Dokončené změny

- **Přenos AI.** Stav 429 předává dobu čekání i uvnitř SSE. Server ji čte z `Retry-After` a běžných tvarů metadat, převádí na sekundy a zahazuje ostatní data poskytovatele. Klient drží dobu čekání pro danou službu po reloadu. Zkouška s kliknutím během čekání ověřila, že nevznikne další požadavek.
- **Výpadky a obnova.** OpenRouter HTTP 400 se při rozpoznaném výpadku změní na 503 i tehdy, když `metadata.raw` obsahuje vnořený objekt. Potvrzený text a celé bloky zůstávají uložené. Když opakovaný pokus selže před prvním znakem, poslední koncept je dál dostupný k pokračování. Kontroly pokrývají výpadek sítě, zrušení, reload, překročení limitu a volbu bezplatné alternativy.
- **GitHub.** Po odepření dočasného tokenu se panel vrátí na připojení. Zápis vyžaduje konkrétní větev a odpovídající revizi a viditelnost. Filtr hlídá tajné údaje i v názvu commitu. Panel při porovnání odmítne změnu spustitelného souboru a přepis zvláštního typu souboru. Změny projdou diffem, výslovným schválením a samostatnou větví.
- **Spouštěč.** Windows CMD ověří přítomnost Node a npm. Společný Node spouštěč kontroluje port ještě před instalací, vytvoří první `.env.local`, ověřuje verzi balíků a přestaví chybějící sestavení. `--repair` opravuje i poškození souborů, které na disku stále existují. Aktualizace a opravy zachovají konfiguraci a stejný původ dat prohlížeče.
- **Výkon.** Výběr historie je v `app/chat-history.ts` a postupuje od nejnovější zprávy k limitu okna a znaků. Jednoduchá syntetická zkouška nad 5 000 zprávami a oknem 40 zpráv dala stejný výběr. Medián sedmi sérií po 2 000 voláních v Node klesl z 0,0109 ms na 0,0005 ms na volání. Měření je omezené na výběr historie. Příchozí text se překresluje nejvýše jednou za 50 ms. Zprávy se stejným Markdownem znovu používají předchozí render. Zápis a výsledné ověření streamu zůstávají samostatné.

## Výsledky ověření

| Kontrola | Výsledek |
| --- | --- |
| Původní stav | Na `c0733c3` selhaly čtyři nové kontroly přenosu doby čekání a rozpoznání strukturovaného výpadku. |
| `npm ci`, lint, typecheck a produkční build | Prošly po čisté instalaci s Node 24 v odděleném prostředí bez přístupových údajů. |
| Vitest a Playwright | 43 z 43 unit a serverových integračních testů. 40 ze 40 testů v Chromiu nad produkčním buildem. |
| `npm audit --omit=dev` | 0 známých zranitelností v produkčních závislostech. |
| Pomalý stream a Ollama adaptér | Lokální produkční server dokončil SSE za 60,138 s a 180,162 s proti simulovanému serveru Ollama na loopbacku. |
| Dlouhá relace v Chromiu | 66 s, pět pokusů o import během generování, vždy jedno místní oznámení, žádný vyskakovací dialog a žádný duplicitní chat. Po reloadu během streamu se obnovil poslední uložený text, generování doplnilo chybějící soubor a tlačítko náhledu fungovalo. Poskytovatel byl simulovaný. |
| Živý OpenRouter | Server viděl 392 modelů, z toho 15 s nulovými cenami v okamžiku testu. Server v režimu FREE ONLY odmítl placený model ještě před generováním. |
| Živá tvorba a úprava | Nemotron 3.5 Super VL (free) vytvořil HTML za 9,9 s a cíleně upravil uložený soubor za 7,8 s. Po obou změnách prošel reload a kliknutí v náhledu. |
| Živá delší konverzace | Stejný model převzal 39 syntetických zpráv a za 31,1 s dokončil tři soubory včetně konce SSE. 6 120 vstupních a 3 528 výstupních tokenů. Všechna tři živá generování dohromady podle OpenRouteru stála 0 USD. |
| Živý GitHub | Přes produkční API se načetl soukromý repozitář, větve, historie, strom, tři zdrojové soubory, issues a pull requesty. |
| GitHub zápis | Chromium se simulovanými službami ověřil připojení, volbu pracovní větve, import dvou souborů, cílenou AI úpravu, diff, zrušení potvrzení a jediný schválený PR. Serverový test ověřil rodiče commitu, strom, nový ref a správnou cílovou větev PR. Konflikt revize, změna viditelnosti a neplatný token jsou testované simulací. |
| Windows a Node | Linuxová zkouška potvrdila první instalaci, opakovaný start bez reinstalace, obsazený port, obnovu sestavení a ukončení po chybě npm. Praktický test CMD na Windows čeká na checklist. |

Automatizované testy navíc ověřily práci s rozsáhlým českým dokumentem, undo, DOCX a PDF, vzorce, grafy, editovatelný export PPTX, přípravu Auto Debug, obnovu zálohy i spuštění více souborů. Speciální zkouška ověřila 62 souborů ve vygenerovaném projektu a shodu jejich obsahu po uložení, reloadu a exportu ZIP. Tyto scénáře používají řízené odpovědi AI.

## Spuštění a předání

1. Na GitHubu otevři v soukromém repozitáři větev `release/v1.3.2-rc`, zvol **Code → Download ZIP** a rozbal soubor do uživatelské složky.
2. Nainstaluj Node.js 24 LTS včetně npm a otevři `Spustit-VibeDesk.cmd`. První spuštění vyžaduje internet. Po hlášení `Ready` otevři `http://127.0.0.1:3000/` v Chrome nebo Edge.
3. Pro AI vyplň ve vytvořeném `.env.local` vlastní `DESK_PASSWORD` o délce alespoň 16 znaků a `OPENROUTER_API_KEY`. `DESK_ORIGIN` ponech prázdný. Ukonči VibeDesk pomocí Ctrl+C, spusť jej znovu, přihlas se a ponech zapnuté FREE ONLY.
4. Pro místní Ollamu nech na stejném počítači běžet Ollamu v lokálním režimu, stáhni kompatibilní model, nastav `OLLAMA_ENABLED=1` a jeho přesné ID v `OLLAMA_LOCAL_MODELS`. Po restartu ověř katalog v Poskytovatelích AI. Dostupnost modelu závisí na kapacitě počítače.
5. Před aktualizací stáhni JSON zálohu v Nastavení. Novou verzi rozbal vedle staré. Přenes vlastní `.env.local` a použij stejnou adresu, port a profil prohlížeče. Podrobnosti, obnova, oprava a Windows checklist jsou v [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).

## Další integrace a zbývající ověření

1. Budoucí změny z `claude/ui-ux` načti až po dokončení práce na UI a založ integrační větev z aktuálního `release/v1.3.2-rc`. Porovnej historii vůči společnému základu `63305df`. Projdi zejména `app/page.tsx`, oznámení, diff, načítání modelů a stav ukládání.
2. Ve výsledné integrační větvi zopakuj `npm ci`, lint, typecheck, unit testy, build, Playwright a zkoušku otevírání náhledu během živého streamu. Ověř mobilní rozvržení, dialogy GitHubu, ovládání klávesnicí a profily před a po migraci. Výsledek připrav jako samostatnou revizi k posouzení.
3. Projdi Windows checklist na obou cílových systémech. Živý commit a PR z VibeDesku ověř jen po určení testovacího repozitáře. App autentizaci, kvóty, dlouhé přenosy po uspání hostingu a skutečný běh Ollamy testuj až v cílovém prostředí.
4. Dlouhodobá vylepšení mají začít oddělením správce streamu od vykreslování chatu a menšími záznamy IndexedDB. Stávající diff a editor už mají vlastní komponenty. Agent potřebuje otevřenou kartu. Automatické slučování současných úprav ve více kartách zůstává otevřené.
