# VibeDesk 1.3 Christmas Release

Větev `release/v1.3-christmas` navazuje na VibeDesk 1.2 Pro v revizi `d527f17`. Před vývojem prošla kontrola úplnosti privátního Git bundle, shody s kopií na Disku, předchozích protokolů a opakovaný test 25/25 ve Vitestu a 28/28 v Chromiu. Původní živý běh 176,008 s je doložený v NIGHTLY_REPORT.md. V nové verzi následoval nový živý požadavek.

[Osobní náhled na Codex Cloud](https://fa030c8046588191a07b2dc0015759b8--3000--preview.chatgpt.site/) · 47 snímků (soukromý odkaz vynechán) · [Návod pro tátu](USER_GUIDE_CS.md) · [Trvalý provoz](DEPLOYMENT_GUIDE.md)

## Uložení a provoz

GitHub konektor i CLI se hlásily jako Krystof570. Přesná cesta vracela 404, vyhledávání mezi viditelnými repozitáři ji nenašlo a GitHub App odmítla dříve schválené založení soukromého repozitáře s chybou oprávnění. Připojení nemůže rozlišit neexistující a skrytý privátní repozitář. Původní lokální origin je Git bundle. Pracovní větev a úplná historie jsou v aktuálním soukromém ZIP a bundle. Kód na GitHubu zatím dostupný není.

VibeDesk jde provozovat lokálně s Node 24 a bez hostingového paušálu. Spustit-VibeDesk.cmd připraví čistou instalaci na Windows. Přímý produkční spouštěč je ověřený na Linuxu, kde odpovídá na 127.0.0.1. Manifest a ikona jsou dostupné, samotná instalace do Edge či Chrome na Windows zbývá. Bez internetu pracují editory se spuštěným místním serverem. Cloudový náhled je určený pro tuto relaci a nenahrazuje vlastní instalaci.

Vercel Hobby má omezený čas funkce a provoz vyžaduje správnou ochranu nasazení. Rozhraní Vercelu neposkytlo existující odpovídající projekt. Automatické vytvoření projektu, účet pro hostování a trvalé vzdálené nasazení se neprovedly. Konkrétní alternativy a nastavení popisuje DEPLOYMENT_GUIDE.md.

## Implementace a stupeň ověření

| Oblast | Dodávka | Ověření a hranice |
|---|---|---|
| Platby a klíče | Omezení skutečných bajtů žádosti, serverové FREE ONLY, blokace neznámé ceny, přihlášení a no-store | Živé ověření OpenRouteru. Žádná známá zranitelnost podle npm audit. Ostatní katalogy a tarifní pravidla v mocku. |
| Výběr AI | Bezplatná alternativa po selhání, volitelné prohledání dalších povolených služeb, ruční potvrzení nové destinace | Přepnutí modelu ověřené v mocku, mezi živými účty je zatím k dispozici jen OpenRouter. Kvóty a neznámé schopnosti zůstávají označené. |
| Trvalost přenosu | Přehled dokončených bloků a omezená délka opakovaného kontextu, zachování revize a striktní editace při obnově | Dlouhé živé SSE i simulace. Rozpracované části velkého souboru se připravují znovu. Dokončené soubory zůstávají v místním návrhu. |
| Agent | Souhlas pro automatický běh, strop kroků, počtu žádostí, odhadu tokenů, opravy a ceny 0 USD, volba místních zápisů, ochrana proti cyklu závislostí | Automatický sled kroků, lokální zápis, checkpoint, 429 a obnova v prohlížeči s mockem. Práce při zavřené kartě vyžaduje worker. Agent provádí omezenou statickou kontrolu a neověřuje sám veškeré chování projektu. |
| Dokument | Nabídka nad výběrem, úprava správného výskytu i u opakovaného textu, fokus, diff, undo, body obnovy | Ověřeno v Chromiu na krátkém i dlouhém dokumentu. Kotva je vázaná na revizi a pozici. Trvalé identifikátory bloků při přesunech a dávkové přijímání více nezávislých změn zůstávají otevřené. |
| Kód | Bezpečný esbuild-wasm pro známý vstup React/TS/TSX, lokální importy a CSS, výběr prvku se zvýrazněním, rozměry a styly | Interaktivní React a neprůhledný iframe ověřeny v Chromiu. Součástí náhledu nejsou libovolné balíčky, backend ani plná kontrola typů. Pro esbuild-wasm a React se používají jejich existující licence. Sandpack či WebContainers by přidaly další závislosti a provozní podmínky. |
| Auto Debug | Zachycení chyby náhledu, návrh a opakovaná kontrola po schválení. Agent může zopakovat odmítnutou statickou úpravu v mezích počtu oprav. | Simulovaná běhová chyba v Business Workspace, návrh, potvrzení a následný výpočet. Úplná automatická oprava všech druhů běhových chyb zůstává mimo aktuální rozsah. |
| GitHub | Zachované řízené uložení na novou větev, čtení, PR, strom, historie a kontrola revize. Opravena volba cíle u právě vytvořeného projektu. | GitHub API a zápisy otestované s náhradou rozhraní. Živý přístup k cílovému repozitáři blokují oprávnění. |
| Průzkum | Česká Wikipedie a volitelný Brave Search s autentizací na serveru. Výsledky lze uložit do dokumentu s odkazy. | Wikipedie živě, Brave mock. Server nestahuje libovolné adresy. Ověření tvrzení a analýza zdrojů vyžadují výběr podkladů. |
| Office | Textový import PPTX, české DOCX a PDF, výpočty a XLSX, zachované grafy, editovatelné prezentace | Inspekce souborů a zpětný import. Office rozvržení, média a všechny formáty nejsou plně věrné. |
| Předání | Označená ukázka, vánoční průvodce, manifest, návody, přenosná záloha | Vizuální prohlídka 47 snímků z běžící aplikace. Opravené zalamování titulku ve světlém i tmavém režimu. PWA offline cache a dlouhodobý hosting zatím nejsou hotové. |

## Ověřené praktické scénáře

- **A, Dokumenty.** Dokument s 35 kapitolami a více než 150 tisíci znaky. Model dostal přesný jeden vybraný odstavec, původní text se obnovil přes undo. DOCX obsahoval český text, nadpisy a tabulku. Při samostatném přehrání záznamu úpravy kapitoly byl z produkční stránky vytištěn PDF. pdftotext ověřil nadpisy, závěr a obsah tabulky.
- **B, Kód.** Živý model vytvořil a poté upravil index.html. V Chromiu se po obou přijetích a obnovení načetl soubor a tlačítko po kliknutí ukázalo Hotovo. V novém živém dlouhém běhu Ultra vznikly tři soubory financí. Při přehrání zachyceného výstupu v prohlížeči prošly částky 2 300 a 125, zůstatek 2 175 Kč a žádná výjimka. Visual Edit a Auto Debug mají vlastní scénáře v Business Workspace s řízeným AI výstupem.
- **C, Agent.** Po automatickém plánu se uložil první lokální návrh. Další krok dostal HTTP 429. Po uložení a obnovení stránky se pokračovalo v tomtéž kroku se zachovaným plánem, kontextem, dokumentem a checkpointem.
- **D, AI.** OpenRouter ověřil klíč, katalog i nulové ceny. Ve zkoušce katalog obsahoval 390 modelů, 15 prošlo cenovým filtrem. Dva živé benchmarky vrátily očekávaný vzorec. Přepnutí a chování při vyčerpání limitů je testované s řízenými odpověďmi.
- **E, GitHub.** Ověřeny simulované repozitáře, větve, historie, soubory, diff a vytvoření návrhu zápisu po potvrzení. Živý zápis se neuskutečnil.
- **F, Rozpočet.** Změny vstupu přepočítaly vzorce a spojený graf. V exportu XLSX byl ověřen vzorec B2-B3 a český text. PPTX obsahoval obě pořadí snímků a editovatelnou tabulku. Zpětný import zachoval text i tabulku.
- **G, Záloha.** Záloha JSON s dlouhým dokumentem byla obnovena v čistém prohlížečovém profilu a konzistence se ověřila znovu po reloadu. Samostatně prošly chybové větve kolize karet, nedostupné sítě a kvóty IndexedDB.
- **H, Provoz.** Čistá instalace, oba produkční buildy, místní pevný port, manifest, přihlášení a HTTP 401 bez relace. Přímý server komunikoval se skutečným poskytovatelem, externí přihlášený portál po uspání nebyl přeměřený.
- **I, Bezpečnost.** Testy Origin, omezení těla bez hlavičky, neznámých cen, bezpečných odkazů, ztracené revize, neoprávněného API, izolovaného náhledu a souborů. Sestavení klienta ani ověřené revize neobsahují aktivní klíč nebo heslo. Kontrola závislostí je jedna z vrstev auditu.

## Měření přenosu

| Cesta | 60 s | 180 s | 300 s | 600 s |
|---|---:|---:|---:|---:|
| Kontrolní prohlížeč 1.2, řízené události SSE | 60,055 s | 180,030 s | 300,061 s | 600,158 s |
| Produkční brána 1.3 na localhostu, řízený protějšek Ollama a limit 660 s | 60,118 s | 180,142 s | 300,214 s | 600,225 s |

Prohlížečový test kontroluje uložení i klik po reloadu. Serverový test kontroluje HTTP, MIME, první a poslední data a [DONE]. Nejde o test omezení hostingu. Serverový limit hostované konfigurace je 270 s. Nový živý požadavek Nemotron 3 Ultra získal hlavičky po 510 ms a skončil po **201,564 s**, stav stop/stop, 5 447 výstupních tokenů, tři celé soubory a 0 USD. Dva živé kroky Super VL na vytvoření a úpravu HTML trvaly 6,631 a 8,466 s. Vykázaly 656 a 895 vstupních tokenů, výstupy 374 a 522. Dva další živé benchmarky spotřebovaly 640 a 640 vstupních tokenů a 348 a 239 výstupních. Všechny vykázaly 0 USD.

## Finální kontroly a další práce

Čistá instalace prošla. Lint, TypeScript, unit a serverové integrační testy, produkční build, širší prohlížečová sada a audit jsou zapsané v DEVELOPMENT_STATUS.md. Podrobnosti oprav jsou v AUDIT_REPORT.md. Navazující kroky jsou v NEXT_SESSION.md, včetně ověření Windows, vzdáleného GitHubu, externího portálu a lokálního workera.

## Commity

- `a822ada` Harden request limits and pricing and add the local Windows release launcher
- `7107efe` Add bounded autonomous jobs, targeted document editing and isolated React workspaces
- `806efda` Preserve the accepted object in GitHub publishing and verify long local streams
- `daa227c` Keep the Christmas greeting separate from responsive workspace layout
- `6a4579a` Document deployment, verify Office migration and prepare the Christmas handoff
- Závěrečný commit přidává tuto zprávu.

## Snímky

Snímky kombinují běžící lokální vydání, simulovaná připojení a testy s živými výsledky. Jsou označené podle scénáře a používají fiktivní data. Stáhnout plné rozlišení (soukromý odkaz vynechán)

![Přehled obrazovek VibeDesk 1.3](docs/vibedesk-13.jpg)
