# Navázání po VibeDesk 4.1.0-rc.1

Pracovní větev release/v4.1-ai-connectivity. Kód vydání je 82aae64. [Návod](VIBEDESK_4.1_START.md) a [report](VIBEDESK_4.1_REPORT.md).

1. Na zařízení příjemce ověř oficiální přihlášení ChatGPT pro Codex CLI, dostupnou kvótu bez placených kreditů a jednu přesnou změnu syntetického dokumentu s návratem. Bez účtu má přednost místní inference.
2. Ověř web v odděleném náhledu s vlastní OAuth návratovou adresou, povolenými uživateli a odhlášením. Produkci neměň bez pokynu majitele.
3. Neodemykej automatické účtování na základě veřejného katalogu. Získej oficiální důkaz o tvrdém stropu tarifu. Pokračuj v testech práce s výběrem a optimalizaci velkých projektů. Pro další aktualizaci zachovej stávající veřejný manifest, dokud nebude ověřeno nové vydání.

---

# Navázání po auditu RC4

Výchozí stav je [auditní větev](https://github.com/Krystof570/vibedesk/tree/release/v4.0-final-audit). [Výsledky a rozsah testů](FINAL_AUDIT_REPORT.md) · [vydání pro Windows](https://github.com/Krystof570/vibedesk/releases/tag/v4.0.0-rc.4).

1. Na zařízení příjemce zkontroluj původ a SHA-256, zálohu, obnovu po restartu a reakci SmartScreen. Neobcházej ochranu systému.
2. V oddělené relaci zkontroluj oficiální přihlášení k bezplatné službě, jednu generaci, revizi a další cílenou změnu. Při nejasné ceně nebo kvótě nepokračuj. Pro srovnání použij pět zadání z reportu. U živých pokusů odděl model, cenu a výsledek od přehrávání podkladů.
3. Doplň měření při několikahodinové práci na slabším stroji, opakuj latenci chatu a prověř možnosti podpisu Windows. Produkce a hlavní větev zůstaly beze změny.

# Navázání na VibeDesk 4.0

Kód Webu a Desktopu je na `release/v4.0-universal-workspace`. Distribuční kandidát Windows používá tag `v4.0.0-rc.3`. [Instalátor a přenosná verze](https://github.com/Krystof570/vibedesk/releases/tag/v4.0.0-rc.3) [Report 4.0](VIBEDESK_4.0_REPORT.md)

1. Pro web vytvoř oddělené Vercel Preview. Nastav přesný HTTPS origin, heslo a šifrovací tajemství. Pokud chceš přihlášení Google, zaregistruj callback a schválené účty podle [návodu](GOOGLE_LOGIN_GUIDE.md).
2. V reálném Preview ověř schválený a neschválený Google účet, přihlášení heslem a krátkou bezplatnou odpověď přes OpenRouter. Klíče příjemce zadávej v průvodci VibeDesku.
3. Na počítači příjemce ověř SHA-256 Windows instalátoru, otevři aplikaci a přenes stávající zálohu. Při prvním spuštění lze začít místně a AI vybrat později. [Návod pro Desktop](DESKTOP_BUILD_GUIDE.md)

# Navázání na VibeDesk 3.3

Větev `release/v3.3-multi-provider` vychází z `a961d7b`. Kód průvodce, automatického směrování a regresí je v `e0022a3`. Závěry jsou v [reportu 3.3](VIBEDESK_3.3_REPORT.md).

1. V odděleném Vercel Preview nastav `DESK_PASSWORD`, `DESK_ORIGIN` a `DESK_SESSION_SECRET`. Sdílení klíčů nechej vypnuté. Ověř první spuštění na samostatném profilu podle [návodu](DEPLOYMENT_GUIDE.md).
2. S vlastním klíčem proveď krátké generování přes OpenRouter. U Gemini nakonfiguruj ověřování přesného nefakturovaného projektu a ověř přepnutí v reálném běhu. Groq ponech diagnostický, dokud není ověřitelný bezplatný tarif.
3. Před předáním ověř provoz z druhého zařízení včetně odstranění vlastního klíče a obnovy práce. Produkční adresu 3.2 používej jako stabilní zálohu.

# Navázání na VibeDesk 3.2

Kandidát `3.2.0-rc.1` je na větvi `release/v3.2-final-polish`. Stabilní větve 3.1 a 3.0 zůstávají výchozími body pro návrat. [Audit 3.2](VIBEDESK_3.2_AUDIT.md) popisuje opravy, změny ovládání a měření.

1. Na Vercelu připrav samostatné ověření kandidáta podle [návodu k nasazení](DEPLOYMENT_GUIDE.md). Na skutečné HTTPS adrese ověř přihlášení z druhého zařízení a použij `checks/deployment-smoke.mjs`.
2. S bezpečně připojeným bezplatným modelem ověř krátkou odpověď a živý benchmark Studio Pramen včetně následné úpravy. V cloudu byl přístup k OpenRouteru a Vercelu blokovaný.
3. Na druhém zařízení vyzkoušej první návštěvu, import a obnovu zálohy. Teprve po funkční kontrole nastav `VIBEDESK_URL` ve vánočním projektu.

# Navázání na VibeDesk 3.1

Větev `release/v3.1-advanced-intelligence` vychází z `167a592`. Větev `release/v3.0-christmas` je stabilní základ. Použij [stav vývoje](DEVELOPMENT_STATUS.md) a [reprodukovatelný benchmark](TESTING.md).

1. Pro nasazení potřebuješ přístup do projektu Vercel a přesný HTTPS původ. Ověř skutečné nasazení podle [návodu](DEPLOYMENT_GUIDE.md). V této relaci odmítl cloudový proxy server požadavky na Vercel a OpenRouter.
2. S bezpečně připojeným bezplatným modelem zopakuj scénáře webu, firemní aplikace, deseti úprav, diagnostiky, dlouhého kontextu, dokumentu a obnovy. Pro obě verze používej stejný model a zadání. Zapiš výsledky prohlížečových kontrol, počet AI volání, tokeny, cenu a kvóty.
3. Teprve po produkční kontrole ověř přihlášení z druhého zařízení a nastav `VIBEDESK_URL` ve vánočním projektu.

# Navázání na VibeDesk 3.0

Větev `release/v3.0-christmas` vychází z `9829995` a obsahuje kandidáta `3.0.0-rc.1`. Změny a ověření jsou v [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).

1. Připoj projekt Vercel k větvi 3.0 a ověř produkční adresu podle [návodu k nasazení](DEPLOYMENT_GUIDE.md). Současný cloudový proxy server vrací pro Vercel a OpenRouter 403, takže tento krok potřebuje přístup k těmto službám.
2. S bezpečně nastaveným klíčem k bezplatnému modelu spusť [živý benchmark Studio Pramen](TESTING.md). Přidej vícestránkový web, interaktivní aplikaci, následnou úpravu, dokument a obnovení přerušeného generování. Zaznamenej skutečně účtovanou cenu a výsledek. Referenční ZIP zůstává reprodukovatelným výchozím stavem.
3. Na druhém zařízení ověř otevření VibeDesku, přihlášení, krátký FREE ONLY dotaz a obnovu práce. Po kontrole nastav `VIBEDESK_URL` ve vánočním projektu.

# Navázání na vánoční vydání 2.3

Pracovní větev `codex/final-christmas-release` navazuje na ověřenou integraci `8ffe39f`. Postup nasazení a propojení přání je v [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md). Po získání přístupu k projektu Vercel ověř skutečnou HTTPS adresu pomocí `checks/deployment-smoke.mjs` a otevři nasazení z druhého zařízení. S dostupným bezplatným modelem proveď živé úpravy podle [TESTING.md](TESTING.md) a porovnej výsledek se třemi kontrolami referenčního ZIPu Studio Pramen. `VIBEDESK_URL` nastav až po kontrole nasazeného VibeDesku.

# Navázání na 2.3

Navazuj z `release/v2.3-integration`, merge `0079277`, obě Claude větve již sloučeny. Neopakuj integraci. Prošly všechny regresní testy. Priorita: živý FREE ONLY benchmark Studio Pramen, bezpečné a jednoduché první spuštění, produkční nasazení a ověření na druhém zařízení. Podrobnosti viz [Report 2.3](VIBEDESK_2.3_REPORT.md).

# Navázání na 2.1

# Navázání na 2.2

Pracovní větev je `release/v2.2-ai-quality`. Nejdřív proveď živý test s bezplatným modelem: import Studio Pramen, zadání na přepínač jazyka, potvrzení formuláře a vzhled. Porovnej úspěšnost a spotřebu s reportem 2.1.

Pracovní větev je `release/v2.1-complete-integration`. Integrační merge obsahuje ovládání náhledu od Claude. Studio Pramen má uložených 15 souborů, deset vyzkoušených následných zadání, funkční položku ceníku a přeložitelnou kartu týmu. Navazuj z importovatelného projektu. Zbývá opravit anglickou navigaci a kontakt, viditelnost potvrzení formuláře a konzistenci stylů a galerie. [Report 2.1](VIBEDESK_2.1_REPORT.md) · [Pracovní projekt Studio Pramen](docs/v2.1/studio-pramen/pracovni-projekt.json)

# Navázání na 2.0

Navazuj na `release/v2.0-advanced-intelligence`. Preview běží z kódu `bd13bd5`. Po obnově denní kvóty nebo připojení ověřeného místního modelu proveď nejdřív živý benchmark ordinace podle zadání a deseti úprav. Zaznamenej snímky před a po, funkční kontroly, model, spotřebu a cenu ze skutečných odpovědí. Potom zopakuj párový živý benchmark 1.7 a 2.0 a ověř Vision, firemní aplikaci a instalaci na Windows. Regresní sada prošla v celém rozsahu. [Report 2.0](VIBEDESK_2.0_REPORT.md) · [Zadání ordinace](docs/v2.0/CLINIC_BENCHMARK_CS.md)

# Navázání na 1.7

Pokračuj z `release/v1.7-unified-professional`. Nejdřív projdi [report 1.7](VIBEDESK_1.7_REPORT.md). Ověř reset denní kvóty OpenRouteru a zopakuj živé generování s fiktivními daty ve FREE ONLY. Ve Windows 10 nebo 11 projdi existující [checklist instalace](DEPLOYMENT_GUIDE.md).

# Navázání na 1.6

Pokračuj z `release/v1.6-intelligent-workspace`. Projdi [report 1.6](VIBEDESK_1.6_REPORT.md). Na stejném vícesouborovém projektu opakuj ověřené funkční scénáře. U generovaných aplikací hlídej pojmenované exporty, inicializaci a vazbu HTML prvků na JavaScript. Před finálním vydáním projdi skutečnou instalaci ve Windows a GitHub zápis jen na explicitně schváleném testovacím repozitáři.

# Navázání na 1.5

Pokračuj z `release/v1.5-project-engine`. Projdi [report](VIBEDESK_1.5_REPORT.md). V čistém profilu Chromium nebo Edge spusť checklist Windows. U dalších živých scénářů měř výsledek po schválení i po obnově. Pokud OpenRouter vrátí omezení, respektuj jeho `Retry-After` a pokračuj od uloženého kroku. Živé externí zápisy z aplikace vyžadují zvlášť schválený testovací repozitář.

# Navázání po VibeDesk 1.4.0-rc.1

Vývoj pokračuje v `release/v1.4-professional`. Ověřená výchozí větev byla `release/v1.3.2-rc` v revizi `f51bf9b`. Rozsah, případné hranice připravenosti a návod k ověření jsou ve [VIBEDESK_1.4_REPORT.md](VIBEDESK_1.4_REPORT.md). Před integrací práce z `claude/ui-ux` porovnej změny v `app/page.tsx`, v dialogu a ve vykreslování náhledu. Použij samostatnou integrační větev.

# Navázání po VibeDesk 1.3.2-rc.1

Aktuální kandidát je na větvi `release/v1.3.2-rc`. Začni [reportem kandidáta](RELEASE_CANDIDATE_REPORT.md). Před finálním předáním zbývá průchod na skutečných Windows a případný živý zápis z aplikace v určeném testovacím repozitáři. Integraci změn z `claude/ui-ux` připrav v samostatné integrační větvi podle reportu.

# Navázání po VibeDesk 1.3.1

Aktuální kód stabilizace je v soukromém `Krystof570/vibedesk` ve větvi `release/stability`. Větev `claude/ui-ux` byla založena ze stejné revize `63305df` pro paralelní práci. Před sloučením zkontroluj společné změny v `app/page.tsx` a zopakuj prohlížečové testy. Stav ověření uvádí [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).

Další ověření má smysl zaměřit na dlouhý přenos přes přihlášený cloudový portál, používání na Windows a schválené GitHub zápisy v samostatném testovacím repozitáři. Při dalším rozšiřování ukládání zvaž menší záznamy IndexedDB, automatické slučování současných úprav a bezpečný lokální worker pro agenta.

# Historický stav po VibeDesk 1.3.0

Pracovní větev je `release/v1.3-christmas`. Počátek aktualizace byl `d527f17` ve verzi 1.2 Pro. Zdroj, historie, snímky a dokumentace jsou v soukromých zálohách. Pro aktuální stav použij `git status -sb`, `git log -8 --oneline` a [zprávu k vydání](CHRISTMAS_RELEASE_REPORT.md).

## Hranice ověření

Produkční build běží v osobním Cloud Preview. Linuxový lokální postup byl prověřen. Windows CMD, trvalý veřejný hosting, produkční ochrana Vercelu a GitHub vzdálené zápisy nemají živé ověření. GitHub identita je Krystof570. Přístup k přesné cestě vrací 404 a GitHub App odmítá založení repozitáře. Historii obnovíš z VibeDesk-1.3.0.bundle podle DEPLOYMENT_GUIDE.md.

## Doporučení podle priority

1. Ověřit Windows s vlastním uživatelským profilem, místním Node 24 a zálohou z původního původu. Po spuštění zkontrolovat ze samostatné neočekávané adresy, že je server vázaný na loopback.
2. Pokud bude soukromý repozitář přístupný, ověřit viditelnost a oprávnění. Poslat samostatnou větev bez force a potvrdit SHA na vzdálené straně. Případně otestovat čtení, PR a CI pouze na schváleném testovacím cíli.
3. Problémy dlouhého přenosu ověřit za vnějším přihlášeným portálem. Srovnat čas z aplikace, brány a poskytovatele včetně uspání a probuzení. Pozor na rozdíl mezi chybou výstupního stropu a ukončením síťového spojení.
4. Zlepšit obnovu velkých strukturovaných operací pomocí atomických dílů, oddělit IndexedDB záznamy po projektech a navrhnout schopnost bezpečně použít lokální worker při zavřené kartě.
5. Ověřit vlastní tarif jednotlivých přímých poskytovatelů a získat důvěryhodný zdroj cen a kvót. Později změřit spotřebu stejných úloh s úpravami kontextového okna.
6. Rozšířit Document Studio o stabilní identifikátory bloků při přesunech, více nezávislých návrhů, kotvené komentáře a test věrnosti Office na dvou skutečných editorech.
