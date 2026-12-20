# VibeDesk 1.7 Unified Professional Edition

Kandidát `1.7.0-rc.1` navazuje na Codex `0c380ec` a přenáší vybrané části z Claude `136f4a1`. Společný základ byl `63305df`. Soukromý náhled běží z commitu `da2620d`. [Produkční náhled v Codexu](https://fa030c8046588191a07b2dc0015759b8--3000--preview.chatgpt.site/). Původní větve a main zůstaly na původních SHA. [Soukromá pracovní větev](https://github.com/Krystof570/vibedesk/tree/release/v1.7-unified-professional)

## Integrace rozhraní

| Oblast | Co je v 1.7 |
|---|---|
| Motivy | Barevné proměnné a varianty komponent ve světlém i tmavém režimu. CodeMirror přebírá aktivní motiv VibeDesku. |
| Navigace a dokumenty | Počty položek v postranním panelu, skupiny nástrojů v dokumentech, přístupné ovládání diffu a omezení animací podle nastavení systému. |
| Diff | Počty změn, čísla řádků a sbalení dlouhých nezměněných pasáží. Zachovává zvýraznění i původní značky změn v GitHub revizi. |
| Chat a soubory | Jeden indikátor aktivity a jeden časovač. Přehled identifikuje model daného požadavku a stav rozpracovaných souborů podle hranic bloků. Posun se drží u konce, pokud uživatel čte nejnovější zprávy. |
| Změny Claude, které se nepřevzaly doslova | Starší samostatný časovač a paralelní stav chatové aktivity nahradila stávající správa streamu. Starší interpretaci hranic bloku nahradila kontrola mezi sousedními značkami souborů. Sbalování diffu má přístupné ovládání a platnou strukturu HTML. |

Změny byly přeneseny jednotlivě. [Claudeův předávací dokument](CLAUDE_PROGRESS.md)

## Projekty a bezpečnost

- Plán může pojmenovat veřejné funkce, jejich argumenty, výsledky, vlastnictví HTML prvků, společný tvar uložených dat a navigaci. Agent dostává i rozhraní již hotových modulů. Statická kontrola ověřuje názvy exportů a počty parametrů, značky a ID DOM i cíle navigace. Výpočty, formuláře, význam dat a jejich trvalé uložení ověřuje provedená funkční kontrola.
- Existující projekt lze upravit v jediném revizně chráněném návrhu. Podporuje přidání, cílenou náhradu, přesun nebo přejmenování a smazání. Přesun přepíše rozpoznané statické místní odkazy. Dočasný nesoulad závislostí je přípustný uvnitř návrhu, finální validace zkontroluje nově zavedené chyby. Přesun a odstranění mají samostatné potvrzení. Undo obnoví původní soubory jako celek.
- Po skutečném selhání funkční kontroly lze ve schvalovacím dialogu vyžádat opravu konkrétního souboru. Do požadavku vstupuje omezený úryvek s revizí a očekávaná a naměřená hodnota. Po návrhu opravy se původní sada znovu provede v izolaci, než uživatel výsledek přijme. Rozepsaná zpráva a její přílohy přitom zůstávají v editoru. Počet pokusů, tokeny i počet volání omezuje pravidlo úkolu.
- FREE ONLY kontroluje server. Neznámá cena a placené volání bez souhlasu jsou blokovány. HTTP nebo SSE zpráva o vyčerpané denní kvótě OpenRouteru má české vysvětlení. Poskytne-li služba platný čas resetu, převede se na dobu čekání. Strukturně poškozený katalog se odmítne dřív, než by mohl shodit dialog.
- Běhové kontroly pracují ve stejném neprůhledném rámci s dočasnými daty. Kód uživatele neběží na serveru. Kontrola verzovaných souborů před pushem nehlásila žádný nález. Produkční audit npm je jedna z kontrol závislostí.

## Živé prověření

OpenRouter veřejně nabízel bezplatný Nemotron 3.5 Super VL, GLM 5.3, Nemotron Lightning, Ultra a Nano Omni i varianty Gemma 4. Produkční API načetlo 15 bezplatných položek katalogu. Přihlášení fungovalo a cookie měla HttpOnly a SameSite=Strict. Chráněný chat bez přihlášení vrátil HTTP 401, jiný původ a placený model pod FREE ONLY HTTP 403 a neznámý model HTTP 404. V žádném z těchto testů se neodeslal placený požadavek.

| Benchmark | Výsledek |
|---|---|
| A · Firemní Studio | Dva skutečné pokusy v produkčním UI. NVIDIA Nemotron 3.5 Super VL Free a GLM 5.3 Free oba vrátily HTTP 429 při tvorbě plánu. Žádné vytvořené soubory. Čas API 340 ms a 117 ms, celé pokusy 3,610 s a 2,779 s. Poskytovatel nevykázal tokeny ani náklady. Autorizovaný diagnostický požadavek potvrdil `free-models-per-day`, hlášený limit 50 a zůstatek 0. |
| B · Deset úprav aplikace z A | Čeká na první funkční živý výstup A. |
| C · Velký importovaný projekt | Skutečný prohlížeč, simulovaný model. 53 souborů, 10 103 řádků, 4 požadavky. Import 1,345 s, celý průchod 9,824 s. Délky předaných zpráv 4 252, 630, 778 a 858 znaků bez zdrojů 50 nesouvisejících modulů. Nový modul změnil výpočet 20 → 28, undo obnovilo původní výsledek i nadpis. Tokeny modelu se nevykazují. |
| D · Dlouhý dokument | 6 004 slov, deset cílených místních změn a kontrola ostatních znaků po každé změně. Undo a redo, DOCX s 12 tabulkami, reimport DOCX a ověření dvanácté kapitoly. 7,963 s, 0 požadavků AI. Regresní sada dále ověřuje obsah PDF, import PDF a obnovu ze zálohy. |
| E · Krátké české pokyny | Deset jednoznačných českých náhrad prošlo místně v D. Interpretace vágních pokynů živým modelem zůstává k ověření. |

## Kontroly a snímky

- Čistá instalace přes `npm ci`, lint, typecheck a produkční build prošly. Vitest **61/61**. `npm audit --omit=dev` našel **0 známých zranitelností**.
- Playwright **53/53** na běžícím commitu. Zachováno všech 48 dosavadních testů Playwright. Nové scénáře ověřují složenou změnu, opravu funkčního selhání, neplatný katalog, velký projekt a deset cílených dokumentových úprav.
- Samostatný test dlouhé konverzace se simulovanou službou uložil a obnovil 32 výměn s přesně 32 požadavky a bez výjimky stránky. Poslední odeslané okno mělo 13 zpráv. Měřená velikost JS haldy před a po byla 6,67 / 10,11 MB. Konverzace přidala 1 097 uzlů DOM a počet aktivních intervalů se po dokončení vrátil na 0. Odečet sám o sobě neprokazuje ani nevylučuje únik paměti.
- V Chromium bylo zachyceno a vizuálně zkontrolováno **180 snímků**. Osmnáct stavů při každé kombinaci dvou motivů a pěti rozlišení. Kontrola nenašla přetečení stránky ani dialog mimo okno. Snímky používají ukázkový projekt a simulovaný katalog. [1920 × 1080](docs/v1.7/prehled-1920.jpg) · [1440 × 900](docs/v1.7/prehled-1440.jpg) · [1280 × 720](docs/v1.7/prehled-1280.jpg) · [768 × 1024](docs/v1.7/prehled-768.jpg) · [390 × 844](docs/v1.7/prehled-390.jpg)

[Chat](docs/v1.7/1440-svetly-chat.jpg) · [Dokument](docs/v1.7/1440-svetly-dokumenty.jpg) · [Editor kódu](docs/v1.7/1440-tmavy-editor-kodu.jpg) · [Živý náhled](docs/v1.7/1440-svetly-zivy-nahled.jpg) · [Agent Studio na mobilu](docs/v1.7/390-tmavy-agent-studio.jpg) · [Správce modelů](docs/v1.7/390-svetly-modely.jpg)

### Dlouhodobý provoz

Na běžícím commitu prošlo ve dvou bězích **33 celých cyklů po 53 scénářích**, tedy **1 749 úspěšných provedení** ve zcela dokončených cyklech. Úspěšné cykly dohromady trvaly **62 min 36 s**. První běh dokončil 25 cyklů za 47 min 08 s. Ve 26. cyklu se jedno kliknutí po undo neplatného JavaScriptu v náhledu neprojevilo, dalších 52 scénářů tohoto cyklu prošlo. Cílené zopakování stejného testu prošlo **25/25**. Po novém spuštění stejného buildu prošlo dalších **8/8 celých cyklů** za 15 min 28 s. Testy tedy pokryly přes hodinu, jeden nepřerušený hodinový průchod bez selhání potvrzen nebyl. Nejvyšší pozorovaná RSS procesu Next.js byla **132 MiB**.

Při samostatném restartu serveru zůstaly ve stejném profilu Chromium zachovány dokument i rozepsaný pokyn. Samostatná simulace přerušeného streamu nad běžícím produkčním sestavením doběhla za **602,237 s**. Po reloadu navázal jen chybějící blok a následný test v živém náhledu prošel. Dlouhodobý chat běžel **53 min 15 s**. V jednom profilu dokončil a po obnovení načetl **54 výměn** s přesně 54 simulovanými požadavky. Kontrolní odečty po dokončených odpovědích nenašly žádný aktivní interval. Po vynucení garbage collection stoupla velikost JS haldy z **6,67 MB na 9,93 MB** při růstu DOM z 429 na 2 362 uzlů. Test zaznamenal nulový počet nezachycených výjimek stránky.


## Windows, GitHub a doporučený postup

- Windows 10 a 11 používají původní `Spustit-VibeDesk.cmd`. Doplněn je postup pro zástupce na ploše, první konfiguraci, zálohu a aktualizaci. Na Linuxu prošel společný Node spouštěč, vlastní port, blokace druhého spuštění na obsazeném portu a čisté ukončení. Živý průchod Windows v této relaci nebyl k dispozici. [Průvodce spuštěním](DEPLOYMENT_GUIDE.md)
- Soukromá pracovní větev byla odeslána bez přepisu historie. Simulované GitHub kontroly pokrývají import, výběr větve, diff a vytvoření návrhu PR po potvrzení. Živý zápis z aplikace do zkušebního repozitáře nebyl proveden.
- Před finálním vydáním ověř dokončení A a navazujících změn B po obnově bezplatné kvóty, skutečný Windows start a interpretaci krátkých nejednoznačných pokynů. Více samostatných vstupních JavaScript modulů v jednom HTML náhledu stále vyžaduje sloučení do jednoho vstupního importu. Statický kontrakt sám neověří datový tok ani chování formuláře.
- Vydání zůstává kandidátem. Skutečné výsledky nepokrývají požadované hodnocení 9,5/10.

## Commity kódu

- `81c32b6` přenáší UI, motivy, diff a indikaci postupu.
- `3b08c3d` přidává kontrakty, revizní návrhy a přetestování po opravě.
- `36b3ef1` rozpoznává denní kvótu a chrání UI před chybným katalogem.
- `a146ab6` zachovává GitHub revizi s číslovaným diffem.
- `da2620d` při opravě návrhu odděluje koncept, přílohy a obnovu hlavní konverzace.

[Postup reprodukce](TESTING.md)
