# VibeDesk 2.1 · Real Intelligence a integrace

Kandidát `2.1.0-rc.1` navazuje na `2eacc4a`. Rozpracovaná 2.1 byla uložena do `release/v2.1-real-intelligence`. Větev `release/v2.1-complete-integration` zahrnuje obě historie, včetně Claude `1bd9bdf`. Starší změny Claude byly integrovány už ve verzi 1.7. Konflikty v editoru, chatu a vrstvách stylů využily aktuální rozvržení 2.1. Nová maximalizace ponechává jeden živý iframe a zachovává stav náhledu po návratu.

## AI, kontext a kvalita

- Katalog llama.cpp používá pevnou loopback adresu a povolené místní modely. Gemini vyžaduje publikovanou nulovou cenu konkrétního modelu pro Free, aktuální katalog a ověření vypnuté fakturace projektu, kterému skutečně patří daný klíč. Přehled ověřených podmínek a postup připojení jsou v [dokumentaci poskytovatelů](docs/v2.1/PROVIDERS_CS.md).
- Krátké české úpravy typu „Promítni novou službu do ceníku“ najdou relevantní soubory i při anglických názvech. Vedlejší úryvky mají menší rozpočet. Agent po přerušení předá konkrétní důvod selhání, zachová dosavadní plán, revize a hotové dávky.
- Český pokyn může začínat cílovým souborem, například „V souboru cenik.html změň cenu na 800 Kč“. Regresní test se simulovanou odpovědí ověřil předání omezeného kontextu, potvrzení revizní náhrady a cenu ve skutečném náhledu.
- Plán rozlišuje navigační odkazy mezi HTML stránkami a skutečné závislosti při sestavení. Zadání aktuální dávky výslovně vyžaduje sjednané ES exporty a standardní `script type=module`. Kompatibilní model dostane schéma plánu. Chybný plán může ukázat pole, které neprošlo validací.
- Testy modelů rozlišují funkční ověření, ruční posouzení a nedostupnost. HTML test klikne na skutečný ovládací prvek a ověří stav před a po akci. Výsledky ověřených úloh mají omezenou váhu při směrování příbuzných úloh.
- Zachycení náhledu v kompatibilním Chromium omezuje stopu na jediný sandboxovaný iframe. Ostatní prohlížeče mohou přiložit vlastní snímek. Posouzení snímku vyžaduje potvrzení konkrétního Vision požadavku. Zjištění se validují, navržené úpravy patří ke stejné revizi a přijetí vyžaduje průchod dostupných kontrol. Uživatelský výběr karty Chrome byl v regresním scénáři simulovaný. Izolovaný browser test a kliknutí po opravě byly skutečné.

## Živé benchmarky

Pokusy pracovaly s fiktivními daty, schválenými bezplatnými modely a normálním rozhraním VibeDesku. Místní Qwen3 4B Instruct 2507 běžel přes llama.cpp na dvou CPU vláknech, s kontextem 16 384 a kvantizací Q4_K_M. Služba běžela jen na loopback portu s privátním klíčem. Lokální inference neúčtuje poplatek za API. Účet Google s ověřitelnou fakturací nebyl připojený pro živý test.

- OpenRouter po obnovení kvóty v krátké odpovědi vrátil HTTP 200 a přesné české „ověřeno“. Vykázal 55 vstupních a 4 výstupní tokeny a 0 USD.
- První pokus Studio Pramen přes Nemotron 3.5 Super VL trval 136 s a spotřeboval 3 požadavky, 6 121 vstupních a 8 648 výstupních tokenů, 0 USD. Ověřený plán měl 13 souborů. Validace odhalila chybějící exporty `init` a `validateForm` ve `script.js`. Nebyla přijata žádná neplatná dávka.
- Druhý pokus se stejným modelem skončil u neplatného plánového výstupu po 165 s, 2 požadavcích, 4 343 vstupních a 6 543 výstupních tokenech, oba za 0 USD. Zpřesnili jsme schéma odpovědi a způsob, jakým benchmark čeká na skutečný stav opravy.
- Qwen v krátké české úloze vrátil 129 vstupních a 3 výstupní tokeny za přibližně 18,4 s včetně čekání na místní slot. Odpověď nesplnila předepsaný jednoslovný výsledek. Tato úloha opravdu prošla VibeDeskem a nebyla simulovaná.
- Vision test modelu Gemma 4 přes OpenRouter zastavil HTTP 429. Výsledek obrazové analýzy se neposuzoval.
- Qwen vytvořil HTML se skutečnou interakcí. Test ověřil stav „Čeká“, klikl v sandboxu a ověřil změnu na „Ahoj“. Vykázal 904 vstupních a 131 výstupních tokenů. Celkový čas byl 321,4 s včetně čekání ve frontě, vlastní výpočet v llama.cpp trval přibližně 61,2 s. Návrh cílené úpravy dokumentu stejný model vrátil s chybným cílem nebo revizí. VibeDesk ho odmítl po 10,2 s při spotřebě 929 vstupních a 32 výstupních tokenů.
- Větší pokus přes Qwen vykonal první požadavek za přibližně 467 s na CPU. Nevedl k ověřenému webu. Druhý místní pokus o plán byl ukončen, aby na stejném výpočetním slotu doběhly kratší funkční testy. Server potvrdil zrušení. Žádné místní požadavky nepoužily placená API.
- GLM 5.3 v pokusu o Studio Pramen vrátil HTTP 429 před vygenerováním plánu. Prohlížeč zachoval úkol ve stavu „Čeká na dostupnost poskytovatele“ v uložené záloze.
- Další pokus přes Nemotron vrátil plán se 14 soubory a první úplnou dávku. Porovnání stejného živého výstupu v obou verzích ukázalo, že validátor 2.0 hledal ovládací prvky chybně v samotném `scripts.js`. Validátor 2.1 ověřil nárok až proti hotovým stránkám a zachoval `styles.css` i `scripts.js` bez nového požadavku. Schopnost celého webu funkčně pracovat vyžaduje dokončení zbývajících dávek a kontrolu stránek.

## Reprodukce

Na místním VibeDesku nastav prostřednictvím soukromé `.env.local` pouze ověřené bezplatné poskytovatele. Skripty využívají přihlášení do VibeDesku, prohlížeč Chromium a fiktivní vstupy. Neměň hlavní relaci prohlížeče, skripty mají vlastní kontext.

```sh
mkdir -p test-results
ENGINE_SITE=http://127.0.0.1:3072 node --env-file=.env.local checks/model-quality-live.mjs LlamaCpp qwen3-4b-instruct-2507 czech html document
ENGINE_SITE=http://127.0.0.1:3072 ENGINE_BACKUP=./test-results/clinic.json node --env-file=.env.local checks/engine-live.mjs D
```

Pro uložení skutečného výsledku lze zadat `ENGINE_SCREENSHOTS` a `ENGINE_ZIP` do soukromé složky. Podklady pro všech deset navazujících změn a kontrolní kritéria jsou v [zadání Studio Pramen](docs/v2.0/CLINIC_BENCHMARK_CS.md).

Při pokračování v testu nastav `ENGINE_RESUME` na uložený `ENGINE_BACKUP` a zvol nový výstupní soubor pro zálohu. Skript obnoví pouze nový samostatný testovací profil.
Pomocí `ENGINE_EDIT_ONLY=1`, `ENGINE_EDIT_START` a `ENGINE_EDIT_END` lze zopakovat jen vybrané úpravy. `ENGINE_SKIP_UNDO=1` ponechá poslední přijatý návrh. Souhrn odděluje spotřebu aktuálního běhu od historie obnovené ze zálohy.

## Nasazení a regresní ověření

Soukromý Codex Preview na portu 3000 provozuje `2.1.0-rc.1` z commitu `dec54835bf35efe51f0b4e13536011ea41e824f8`. Dokumentační commity jsou nad ověřeným sestavením. Lokální model je dostupný při běhu místního procesu llama.cpp. Po restartu prostředí může vyžadovat znovuspuštění samostatného modelového serveru.

- Čistá instalace přes `npm ci`, lint, TypeScript a produkční build prošly. Vitest 70/70 a Playwright 63/63. Audit produkčních závislostí vrátil 0 nalezených zranitelností.
- Browser scénáře ověřily obsah ZIP, editovatelný DOCX, vzorce XLSX, náhled, konflikt revize, historii, obnovení dávky, HTTP 503 a HTTP 429. GitHub scénáře aplikace používají řízené odpovědi včetně schvalovaného zápisu. Skutečné čtení soukromého repozitáře a push integrační větve proběhly přes autorizovaný GitHub účet. Aplikační GitHub token v tomto prostředí nebyl nastavený.
- Produkční stránka odpověděla HTTP 200 na síťovém rozhraní hostitele. Soukromý portál bez přihlášení odpověděl HTTP 401. API ověřilo verzi, revizi, zabezpečenou cookie, odmítnutí chatu bez přihlášení a blokaci cizího původu i placeného modelu.

## Studio Pramen · vytvořený kandidát

Nemotron skutečně vytvořil 14 zdrojových souborů a 1 590 řádků. VibeDesk po opravě validace přijal první dva uložené soubory bez opakovaného generování a před poslední dávkou obnovil 12 souborů. Poslední dávka nejprve použila nedostupné externí obrázky. Po upřesnění izolace model sám vytvořil galerii s místními výplněmi a aplikace znovu využila všech 12 hotových souborů. Výsledek vznikl přes rozhraní VibeDesku s nulovými vykázanými náklady. [Stažení vygenerovaného ZIP](docs/v2.1/studio-pramen/prvni-verze.zip) · [Desktop](docs/v2.1/studio-pramen/desktop.png) · [Mobilní kontakt](docs/v2.1/studio-pramen/mobil-kontakt.png)

Dokončený běh s obnovami měl 14 zaznamenaných požadavků na plánování a soubory, 29 658 vstupních a 29 549 výstupních tokenů, 0 USD. Dřívější oddělené pokusy uvádí kapitola o živých benchmarkách.

| Kritérium | Ověření kandidáta |
| --- | --- |
| Struktura a titulky | 12 různých HTML stránek, všechny s titulkem. |
| Navigace | V prohlížeči prošly přechody na Služby, Ceník a Kontakt. Mobilní tlačítko menu mění stav při aktivaci klávesnicí. |
| Responzivita a izolace | Na úzké šířce ověřeno bez horizontálního přetečení. Náhled zůstal v `sandbox="allow-scripts"`. |
| Formulář | Prázdný formulář byl neplatný. Po platném vyplnění se potvrzení nezobrazilo. Skript přidává třídu `visible`, ale ponechává `hidden`, která ve stylu vynucuje skrytí. |
| Jazyky | Přepínač mění jazyk dokumentu, ale názvy odkazů a hlavní nadpis kontaktu zůstávají česky. Žádná z 12 stránek neobsahuje atributy s anglickým textem, které její skript očekává. |
| Design a galerie | Desktop i mobil byly vizuálně zkontrolovány. Hierarchie a rozvržení jsou jednodušší než u referenčního Dentivisu. Části používají odlišné struktury menu a galerii tvoří výplně. Profesionální cílová úroveň nebyla dosažena. |

Nezávislou kontrolu uloženého ZIP lze zopakovat příkazem `node --env-file=.env.local checks/clinic-audit.mjs docs/v2.1/studio-pramen/prvni-verze.zip` proti místnímu VibeDesku na portu z `ENGINE_SITE`. Pro `po-benchmarku.zip` zapni `ENGINE_CLINIC_FOLLOWUPS=1`, aby se ověřila také cena a překlad nové karty. Při selhání kontroly skript vrací nenulový kód.

### Navazující změny

První zadání „Udělej hlavní stránku elegantnější“ původně vrátilo pouze analýzu. Po zkrácení historie a vynechání již vygenerovaných mezivýsledků vrátil stejný model revizně chráněný návrh za 11,6 s místo 253,4 s. Vstup klesl z 8 839 na 4 823 tokenů a výstup z 11 099 na 668 tokenů. Návrh upravil `styles.css` a `index.html`. Nové selektory se na úvodní stránce nepoužily a oba zachycené snímky mají stejná obrazová data. Vizuální kritérium proto neprošlo.

Druhý přijatý návrh zachoval soubory a změnil barevnost samostatného ceníku. Barevnost celého webu nedokončil. Anglické texty a zobrazení potvrzení formuláře v této verzi opět neprošly funkčním auditem. Samostatnou opravu formuláře s Nemotron 3.5 Lightning zastavil časový limit 270 s. [ZIP po dvou přijatých návrzích](docs/v2.1/studio-pramen/po-dvou-upravach.zip) · [Snímek po úpravách](docs/v2.1/studio-pramen/po-dvou-upravach.png)

Třetí zadání o přidání samostatné služby nejprve vrátilo jen otázku bez návrhu. Po zapojení revizně chráněného plánu skutečný Nemotron změnil `sluzby.html` a vytvořil `sluzba-4.html`. Zbylých 13 souborů zůstalo beze změny. Navigace na Služby, Ceník a Kontakt, mobilní rozměr a odmítnutí prázdného formuláře se po této změně znovu ověřily. [ZIP po třetí přijaté změně](docs/v2.1/studio-pramen/po-trech-upravach.zip)

| Krok | Výsledek živé zkoušky |
| --- | --- |
| 4 · Ceník | První návrh selhal na kontrole zdroje, další odpověď byla jen textová. Po upřesnění vznikl přesně jeden nový řádek v `cenik.html`. Chromium ověřilo preventivní konzultaci za 800 Kč. Zbývajících 14 souborů se nezměnilo. |
| 5 · Anglická verze služby a ceníku | Návrh neobsahoval odpovídající zdroj pro každou náhradu. VibeDesk zachoval stávající soubory. |
| 6 · Fiktivní členka týmu | Změnil se pouze `tym.html`. V prohlížeči prošlo přepnutí nové karty Moniky Rákosové z české role na anglickou a zpět. |
| 7 · Ovládání mobilního menu | Návrh změnil pouze `scripts.js`. Úplná obsluha klávesnicí zůstala neověřená. Změnu následně odvolal krok 10. |
| 8 · Kontaktní formulář | VibeDesk odmítl neplatnou nebo nedokončenou operaci. Prázdný formulář odmítá odeslání, platný stále nezobrazuje potvrzení. |
| 9 · Galerie | Úryvek zdroje neodpovídal uloženému souboru. VibeDesk změnu neaplikoval. |
| 10 · Obnova | Pokyn „Vrať poslední změnu“ obnovil stav před krokem 7. Kontrola porovnala všechny soubory se stavem před úpravou a potvrdila shodu. Obnova nepotřebovala volání modelu. |

Pokračování s kroky 4 až 10 a následné cílené opakování kroku 4 využily sedm požadavků na bezplatný Nemotron 3.5 Super VL. Model vykázal celkem 33 304 vstupních a 8 631 výstupních tokenů a 0 USD. Druhé samostatné prohlížečové ověření potvrdilo novou položku ceníku, překlad nové karty, klávesovou aktivaci mobilního menu a izolaci náhledu. Překlad hlavní navigace a kontaktu a potvrzení formuláře znovu selhaly. ZIP po benchmarku obsahuje 15 souborů a 1 784 řádků. [Výsledný ZIP](docs/v2.1/studio-pramen/po-benchmarku.zip)

Pracovní projekt uchovává rozhovor a revize. Import v čistém prohlížeči a reload ověřily zachování 15 souborů, 55 zpráv a pěti revizí aplikace. Načti jej přes **Projekty → Importovat**. [Pracovní projekt Studio Pramen](docs/v2.1/studio-pramen/pracovni-projekt.json)
