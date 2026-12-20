# VibeDesk 1.6 Intelligent Workspace

Kandidát `1.6.0-rc.1` navazuje na ověřený commit `aca9f76` ve větvi `release/v1.5-project-engine`. Zdroj kandidáta patří do [soukromé pracovní větve](https://github.com/Krystof570/vibedesk/tree/release/v1.6-intelligent-workspace).

## Změny proti 1.5

| Oblast | 1.5 | 1.6 |
|---|---|---|
| Analýza projektu | Textové úryvky podle shody slov | Místní inkrementální index souborů, syntaktických deklarací, výskytů a obou směrů závislostí |
| Kontext | Prvních 2 400 znaků zadání a úryvky závislostí | Úplná znění očíslovaných požadavků přiřazených k dávkám, kompaktní rozhraní závislostí a přehled předaných údajů |
| Úprava existující aplikace | Samostatné návrhy a opravy v chatu | Plán vybraných cest a trvalý pracovní návrh s revizí. Po kontrole diffu se všechny cílené náhrady zapíší společně. |
| Paměť | Čtyři poznámková pole | Devět oblastí v původní místní paměti, přehled úkolů a výběr poznámek podle dotazu se souhlasem a filtrem citlivých údajů |
| Diagnostika | Syntaxe, chybějící cesty a výjimky | Navíc dohledatelné pojmenované a výchozí exporty, duplicitní HTML identifikátory a možnost spustit stávající funkční testy nad finálním návrhem včetně rozměru náhledu |
| Směrování | Úspěchy podle režimu a fáze | Navíc záznam záměru požadavku, například plán, analýza, programování, přesná úprava nebo dokument. Doložená cena a FREE ONLY se dále ověřují na serveru. |

Rozpracovaná revize je samostatná položka fronty a je součástí zálohy. Před finálním zápisem se znovu ověří revize původního objektu. Při konfliktu se práce uchová jako návrh a pro nové pokračování se vychází z aktuální revize. Dokončený krok se po načtení zálohy znovu neposílá. U velkých nebo nejednoznačných změn může být nutné připojit kratší přesný úryvek či rozdělit úkol.

## Praktické benchmarky

Data byla fiktivní. Živé scénáře běžely proti OpenRouteru v produkčním VibeDesku s čistým kontextem Chromium. Ceny a tokeny dodal poskytovatel. E2E scénáře s řízeným přenosem jsou níže označené samostatně.

| Scénář | Model | Čas | AI požadavky | Vstup / výstup / uvažování | Cena | Výsledek |
|---|---|---:|---:|---|---:|---|
| A · první živé vytvoření | Nemotron 3.5 Super VL Free | 116,819 s | 7 | 10 981 / 11 478 / 0 | 0 USD | 12 souborů, 1 301 řádků. Aplikace se uložila, funkční kontroly neprošly. |
| A · ověření po doplnění kontroly exportů | Nemotron 3.5 Super VL Free | 101,276 s | 7 | 12 328 / 8 323 / 0 | 0 USD | 11 souborů, 944 řádků. Statická kontrola modulů prošla, formulář úkolů selhal. |
| C · živá změna velkého projektu | Nemotron 3.5 Super VL Free | 9,697 s | 3 | 2 854 / 279 / 0 | 0 USD | Změny ve dvou souborech, přesný diff, funkční změna z 10 na 15 a návrat na 10 po undo. |

První A odhalilo nesoulad pojmenovaných exportů mezi moduly. Druhý živý průchod vygeneroval kompatibilní importy, ale stejný identifikátor `tasks` pro sekci i pro seznam. Renderer kvůli tomu přepsal obsah celé sekce včetně formuláře. Diagnostika teď tento rozpor zachytí před uložením nové dávky. Návazný průchod našel další nesoulad způsobu přepínání sekcí s CSS a chybějící ovládací prvky. Samotné ověření syntaxe a struktury neposkytuje důkaz funkčnosti všech obrazovek.

### B · Úpravy vygenerovaného Firemního Studia

Generovaný ZIP byl importován zpět do VibeDesku. Dílčí AI návrh prošel schválením a opravil vazbu seznamu úkolů, ale kontrola odhalila další problémy s viditelností a inicializací. Druhý pokus se přes plnou kontrolu formátu nedostal. Server nyní požaduje JSON i u editační dávky modelu, který tento formát uvádí. Závěrečný pokus stále nedokončil celý opravný návrh. Benchmark pěti komplexních úprav je neúplný.

### C · Místní index a spotřeba kontextu

Deterministický test analyzoval **55 souborů a 10 105 řádků**. Studený průchod trval 166,6 ms, vyhledání 9,7 ms a aktualizace 0,36 ms. Znovu se parsoval jeden změněný soubor. První tři výsledky jednoho kontrolního dotazu obsahovaly všechny tři očekávané soubory. Měření přesnosti 3/3 vychází z tohoto kontrolního dotazu. Místní průchod měl nulovou spotřebu AI.

Živý průchod použil jiný fiktivní projekt s **54 soubory a 10 254 řádky**. Projekt obsahoval 288 362 znaků. Model obdržel 3 883 znaků v plánovací zprávě a 982 a 1 367 znaků v editacích. Surový obsah 50 pomocných modulů se neposílal. Vybrané cíle `logic.js` a `index.html` odpovídaly dvěma požadovaným úpravám.

### D · Přerušení a obnova

Playwright použil skutečný prohlížeč a simulovaného poskytovatele. Po prvním připraveném souboru druhý požadavek skončil na výstupním limitu. Reload zachoval první dílčí návrh. Agent dokončil druhý soubor bez nového generování prvního, před zápisem spustil funkční kontrolu při 375 px a po přijetí změn provedl funkční test i undo. Samostatné regresní testy pokrývají výpadek sítě, zrušení, 429, přepis ze zastaralé karty, obnovu ze zálohy a ztracené ukončení streamu.

### E · Dokumenty

Zachovaný regresní průchod vytváří 35 kapitol s více než 26 000 slovy. Simulovaná cílená AI změna upraví jediný výběr. Test porovnává celý dokument, ověřuje návrat, obsah DOCX s tabulkou a načtení zálohy v čistém prohlížečovém profilu. Ověření PDF využívá Chromium a čtení exportovaného textu. Nový scénář s více než 5 700 slovy porovnal každý znak po jediné schválené místní náhradě. Z exportu DOCX vyčetl 12 tabulek a reimport z PDF potvrdil poslední kapitolu a novou větu. Místní scénář spotřeboval 0 AI požadavků. Kompatibilita s konkrétní verzí Microsoft Office čeká na ověření.

## Regresní sada

Čistá instalace přes `npm ci`, lint, typecheck a produkční build prošly. Jednotková sada prošla **57/57** a kompletní prohlížečová sada prošla **48/48**. Audit produkčních závislostí hlásí **0 známých zranitelností**. Původních 50 testů Vitest a 45 testů Playwright zůstalo zachováno.

## Kandidát a dokumentace

- `95ba399` přidává index, projektový kontext, diagnostiku a revizně chráněné úpravy agenta.
- `b60cba5` vyžaduje strukturovaný JSON v editační dávce tam, kde jej model nabízí. Rozhraní má vlastní regresní test s omezením ceny a výstupu.
- [Pokyny k reprodukci testů](TESTING.md) · [Přehled známých omezení](KNOWN_ISSUES.md)

## Bezpečnost a připravenost

- Indexace a práce s požadavky probíhají místně. Poznámky se sdílí až po zapnutí paměti. Známé formy citlivých hodnot se z automatického výběru vyřazují. Nastavená serverová tajemství navíc chrání existující kontrola požadavku.
- Aplikace i testy běží v neprůhledném rámci. Stav testu vychází z provedené kontroly, přijetí změny je samostatné rozhodnutí. Kód uživatele neběží na serveru.
- Windows 10 a 11 mají postup v [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md). Průchod ve skutečných Windows čeká na ověření. Základní lokální provoz a hostovaný náhled používají Node 24.
- Původní simulované scénáře GitHubu pokrývají výběr větve, import, porovnání, schválený zápis a konflikty. Zdroj kandidáta se publikuje pouze do pracovní větve. Živé zápisy z aplikace vyžadují zvlášť schválený testovací repozitář.
- Před finálním vydáním je potřeba dokončit praktické ověření všech funkcí komplexní aplikace včetně návazných úprav a ověřit instalaci ve Windows. Celkové hodnocení 9,5/10 zůstává otevřené.
