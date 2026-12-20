# VibeDesk 1.5 Autonomous Project Engine

Kandidát `1.5.0-rc.1` navazuje na `3ccab42` z větve `release/v1.4-professional`. Pracovní větev `release/v1.5-project-engine` je v soukromém repozitáři Krystof570/vibedesk.

## Příčina selhání ve verzi 1.4

Automatický výběr zvýhodňoval delší kontext, horní limit výstupu a deklaraci strukturovaných odpovědí. Velikost modelu nebyla součástí výběru pro komplexní vývoj. Katalog potvrzuje u LiquidAI LFM3-1.7B okno 262 144 tokenů a výstup 8 192 tokenů. Nezávislý pokus vyčerpal celý výstup na uvažování za 24,677 s a nevytvořil soubor. Pořadí tehdejšího katalogu už nelze reprodukovat. Regrese kontroluje pořadí při odpovídajících modelových metadatech a pokus s 8 192 tokeny uvažování.

Verze 1.4 používala nízkou úroveň uvažování a skrytí jeho obsahu. Skrytí obsahu nemění spotřebu u poskytovatele. Textový plán agenta navíc neurčoval povinné soubory výsledku. Stav v chatu zůstával mezi připojením a prvními textovými bloky obecný. Konečný stav dřívějšího ručního pokusu s Nemotronem nebyl k dispozici.

## Změny

| Oblast | 1.4 | 1.5 |
|---|---|---|
| Velká aplikace | Textový plán a samostatné operace | Manifest cest a závislostí, topologické pořadí, jedna nebo dvě cílové cesty na žádost, nejvýše 48 plánovaných souborů při zvýšených limitech |
| Obnova práce | Záchrana dokončených bloků ze streamu a stav kroku | Dávky mají samostatný trvalý stav a v případě přerušení se opakují pouze chybějící operace. Návrh pro kontrolu lze znovu otevřít z uloženého stavu. |
| Směrování | Kontext, funkce, ceny a obecná historie | Požadavky konkrétní fáze, použitelnost výstupu, odmítnutí malých modelů u rozsáhlého vývoje, konkrétní informace o vyčerpání výstupu a naměřené uvažování |
| Kontext | Průběžná historie a přílohy | Fáze souborů dostává stručný plán, původní požadavky a omezené úryvky přímých závislostí. |
| Testy | Jednorázové kliknutí a porovnání textu | Uložené sady s vyplněním, kliknutím, očekávanou hodnotou, viditelností, restartem a záznamem runtime výjimky |
| Opravy | Návrh Auto Debug a kontrola zdrojů | Skutečné chyby ze statické kontroly umožňují omezený opakovaný krok. Funkční selhání může připravit opravu k ručnímu schválení a opakování sady. |
| Živý stav | Obecné generování a konečný výsledek | Architektura, aktuální soubor, dokončené dávky z celkového plánu, čekání na poskytovatele, čas a vykázané tokeny |

Každý nový projekt se ukládá nejprve do rozpracovaného stavu. Dávka se zapíše pouze s odpovídajícími cestami a úplným obsahem. K ukončeným souborům se agent nevrací bez nové změny. Zápis aplikace do editoru má závěrečný diff a potvrzení. U stávajících objektů běží dosavadní revizní kontrola a body obnovy. Pro testy lze použít i statické JavaScript moduly s relativními lokálními importy ve stávajícím browserovém kompilátoru.

## Živé benchmarky

Použit produkční Node build, přímé spojení s OpenRouterem a skutečná obsluha v Chromium v novém prohlížečovém kontextu. Datum běhu 20. prosince 2026. Data jsou fiktivní. A a C proběhly na průběžném kandidátu 1.5, B a jeho oprava na výsledném produkčním buildu. Řádky se počítají z exportovaných zdrojů nebo textu dokumentu. Čas zahrnuje odeslání, generování a přijetí návrhu. Vykázanou cenu a tokeny dodal poskytovatel. Skript je v `checks/engine-live.mjs`.

| Scénář | Model | Uloženo | Čas | AI požadavky | Vstup / výstup / uvažování | Cena | Funkční kontroly |
|---|---|---|---:|---:|---|---:|---|
| A · Project Studio | Nemotron 3.5 Super VL Free | 6 souborů, 862 řádků | 92,337 s | 4 | 5 089 / 7 535 / 0 | 0 USD | 3/3 |
| B · Business Workspace, před opravou | Nemotron 3.5 Super VL Free | 4 soubory, 476 řádků | 55,243 s | 3 | 4 333 / 3 888 / 0 | 0 USD | 2/5 |
| B · Schválená oprava | Nemotron 3 Nano Omni Free | 2 přesné náhrady v app.js | 16,883 s | 1 | 2 277 / 1 002 / 846 | 0 USD | 3/3 opakované kontroly |
| C · Technická dokumentace | Nemotron 3.5 Super VL Free | 1 dokument, 86 řádků | 71,360 s | 1 | 881 / 8 546 / 7 130 | 0 USD | 4/4 |

U A prošel počet souborů, přidání úkolu a jeho zachování po restartu. Samostatnou funkční kontrolu všech variant Kanbanu, filtrů a motivů tento benchmark nepokrývá. Předchozí pokus Nemotronu vrátil ve fázi souborů i cesty mimo aktuální dávku. Upřesnění samostatné instrukce pro dávku, formátu plánu a tolerance neplatných volitelných testů umožnilo celý uvedený průchod.

U B prošel počet souborů a přidání zakázky. Po restartu chyběla zakázka, což se projevilo ve výpočtu i v CSV. První cílený AI návrh byl kvůli nepřesnému původnímu úryvku bezpečně zamítnut. Další schválený návrh opravil restart použitím společné instance správce. Při dalším ověření zůstal součet 0 Kč. Druhý problém byl ve volání `addOrder(id, title, qty, price)`, kterému rozhraní předávalo tři argumenty. Při závěrečném ověření Nano Omni připravil dvě revizně chráněné náhrady v jednom návrhu. Po schválení znovu prošel restart, součet 100 Kč i kontrola obou zakázek v obsahu CSV. Byly nalezeny a opraveny dvě funkční chyby. Úspěšné generování a tento opravný průchod dohromady využily čtyři AI žádosti, 6 610 vstupních a 4 890 výstupních tokenů. Tabulka vede dřívější neúspěšné pokusy odděleně od těchto hodnot.

Dřívější pokusy B skončily také na chybném plánu. Plánovač teď uvádí konkrétní chybějící cesty nebo cyklus a pro každý krok zachovává výslovně zadané funkční požadavky.

U C prošlo ověření struktury a tabulek, přesná revizně chráněná změna věty z 7 na 14 dní, kontrola obsahu DOCX a obnova ze zálohy v čistém prohlížečovém kontextu. Přesná změna proběhla místně a použila 0 požadavků AI. V prvním průchodu benchmark nepředal přihlašovací relaci čistému kontextu. Po opravě testovacího skriptu obnova prošla.

Při prvním B testu GLM 5.3 vrátil HTTP 400 s informací, že daná trasa vyžaduje uvažování. Logika teď posílá nízkou intenzitu, pokud ji model uvádí. Další pokus GLM 5.3 a pokus Gemma 4 skončily na HTTP 429. Tyto odpovědi nedoložily žádné tokeny ani vznik výsledku.

Katalog v průběhu práce vracel 479 položek, z nich 15 s doloženou nulovou cenou. Byly dostupné katalogové položky Nemotron 3.5 Super VL, Nemotron 3 Ultra, Nemotron 3 Nano Omni, Nemotron 3.5 Lightning, GLM 5.3 a Gemma 4. Katalogový záznam dokládá deklarované schopnosti a cenu, zatímco dostupnost konkrétní trasy ověřuje až volání. Trasy Ultra a Lightning byly ověřeny v katalogu. Nano Omni byl použit pro cílenou opravu v B.

## Regrese a provoz

Čistá instalace `npm ci` s Node 24, lint, typecheck a produkční build prošly. Vitest **50/50**, Playwright **45/45**. `npm audit --omit=dev` našel **0 známých zranitelností**. První průchod celé sady odhalil příliš široké přepnutí dvousouborové aplikace na projektový plán a dvojznačnou identifikaci panelu diagnostiky. Obě regrese jsou opravené. Původních 47 Vitest a 43 Playwright scénářů zůstalo zachováno.

Nové regresní testy pokrývají výběr modelu, odmítnutí cyklu a neplatného výstupu, audit 36 souborů s uložením a obnovou v polovině, přerušení v prohlížeči a znovuotevření návrhu bez přegenerování. Funkční sada se vykonává v neprůhledném rámci s vlastními dočasnými daty a kontrolou zdroje, relace a požadavku. Pro statická a prohlížečová ověření jsou odpovědi poskytovatelů simulovány.

Produkční lokální server vrátil HTTP 200 na úvodní stránce. Neautorizovaný chat vrátil 401, cizí původ 403 a placený model v režimu FREE ONLY 403. Server odmítl i požadavek projektového agenta bez výstupního stropu. Prohlídka obsahu i skutečných konfigurovaných hodnot před commity nezjistila klíče v souborech Git. Větev a soukromá viditelnost byly ověřeny přímo na GitHubu. Zápis z aplikace do GitHubu pokrývají simulované testy, pro živý test chybělo schválené testovací úložiště. Kandidát se nenasazuje veřejně. Windows 10/11 checklist je v `DEPLOYMENT_GUIDE.md`. Cloudové ověření běželo na Linuxu, průchod spouštěčem CMD čeká na skutečné Windows prostředí.

## Uložení kandidáta

- `2622a74` ukládá plánování, dávky a izolované testovací sady.
- `bfdcbc1` upravuje komunikaci při pokračování a chování skriptů v náhledu. Přidává skripty živého ověření.
- Výsledky a dokumentace jsou v posledním commitu pracovní větve. Při spuštění v soukromém Codex Preview hlásí běžící verzi a commit aplikace v Nastavení.
- Zdroj je v [soukromé pracovní větvi](https://github.com/Krystof570/vibedesk/tree/release/v1.5-project-engine).

## Připravenost

Kandidát je určen k pokračování nezávislých zkoušek. V tomto průchodu vzniklo živě šest souborů v A a čtyři v B. Vyšší počty ověřuje deterministický průchod 36 souborů. Statistika živých průchodů vychází z výše popsaných pokusů. Bezplatné modely mají proměnlivou dostupnost a mohou vrátit chybný plán, chybné selektory nebo neúplný kód. Fronta pokračuje pouze v otevřené kartě. Automatické generování se vztahuje na nové statické webové aplikace. Funkční oprava vyžaduje schválení v porovnání a ověření výsledné verze aplikace.
