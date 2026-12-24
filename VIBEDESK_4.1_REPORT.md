# VibeDesk 4.1.0-rc.1 · živá AI, předání práce a připravenost k vydání

24. prosince 2026 UTC · [pracovní větev](https://github.com/Krystof570/vibedesk/tree/release/v4.1-ai-connectivity) · [vydání](https://github.com/Krystof570/vibedesk/releases/tag/v4.1.0-rc.1) · [první projekt krok za krokem](VIBEDESK_4.1_START.md) · [poskytovatelé a oficiální zdroje](VIBEDESK_4.1_PROVIDERS.md)

**Verdikt pro dárek — ano s předchozím nastavením, 6/10.** Doporučuji instalovanou verzi a před předáním společně otevřít první projekt. Přímý chat bez placeného API se skutečně podařil s místním modelem. Instalátor model ani jeho server neobsahuje. Na cílovém počítači nebyly změřeny rychlost a dostupná paměť. Pro kvalitnější úlohy má otec možnost použít vlastní ChatGPT Plus. Přímý Codex vyžaduje samostatnou instalaci a ověření jeho účtu. Žádné cloudové službě jsem neposlal placený požadavek.

**Hlavní výhrada** je kvalita samostatně vytvořených výstupů. Ani větší místní model nedodal funkční CRM nebo prémiový web na první pokus. Naopak přesné změny vybraných řádků zvládl po jednom upřesnění. Pro běžnou práci doporučuji krátké úseky, kontrolu rozdílů a ověření v náhledu po každém kroku. Předání bez nastavení s příslibem špičkového automatického vývoje nedoporučuji.

## Instalace a kontrola souborů

**Oba soubory Windows x64 jsou bez digitálního podpisu vydavatele.** Nejdřív v RC4 zvol Nastavení → Stáhnout zálohu. Záloha není šifrovaná. RC4 ukonči. Stažený soubor ověř pomocí PowerShellu `Get-FileHash` a [kontrolních součtů](https://github.com/Krystof570/vibedesk/releases/download/v4.1.0-rc.1/SHA256SUMS.txt). Při neshodě nic nespouštěj. Instaluj do stejného profilu Windows, data nemaž. Před případným návratem ulož novou práci zvlášť a použij [RC4](https://github.com/Krystof570/vibedesk/releases/tag/v4.0.0-rc.4) s původní zálohou.

| Soubor | Bajty | SHA-256 |
|---|---:|---|
| [Setup.exe](https://github.com/Krystof570/vibedesk/releases/download/v4.1.0-rc.1/VibeDesk-Desktop-4.1.0-rc.1-x64-Setup.exe) | 139 118 521 | `a5481d6545f91838c41f45122c779d70fd000a8e183912a8c4ac674154378c5d` |
| [Portable.exe](https://github.com/Krystof570/vibedesk/releases/download/v4.1.0-rc.1/VibeDesk-Desktop-4.1.0-rc.1-x64-Portable.exe) | 124 934 051 | `98757180d99ef407427e462cee6862df8b266c8b1570a3075d02e60dceb73a5a` |

### Doporučený začátek pro otce

1. **Bez další registrace** otevři Nastavení → Správa AI → Práce s externí AI. Vyber soubory, rozbal přesný obsah k předání a po kontrole zkopíruj zadání do ChatGPT. Výsledný JSON vlož zpět. Zvol Zobrazit rozdíly a až poté Přijmout nebo Odmítnout. Přes Zpět a Verze se lze vrátit.
2. **Přímý chat bez cloudového API** zprovozni podle [návodu pro Windows s odkazy na ověřené váhy](VIBEDESK_4.1_START.md). Spusť llama.cpp na 127.0.0.1 na portu 11435. Ve Správě AI vyhledej LlamaCpp a zvol qwen-coder-local. Ověř Pouze místní AI. Zadej v režimu Dotaz „Odpověz jediným slovem JAVOR.“ Zkontroluj odpověď po obnovení.
3. **Codex přes Plus** vyžaduje nativní codex.exe na systémové cestě. Po `codex login` vyber Sign in with ChatGPT. Nepovoluj dobíjení a ověř zahrnutou kvótu. V Práci s externí AI zkontroluj přihlášení a předání potvrď pro konkrétní úkol. Stav přihlášení nedokazuje zůstatek předplatného.
4. **Úpravy samotného VibeDesku** jsou v Nastavení → Přizpůsobení pomocí AI. Napiš požadavek a vygeneruj zadání. Zkontroluj jeho obsah. Pomocí odkazu na sestavení dej AI k dispozici zdrojový kód, případně na GitHubu vytvoř vlastní fork se všemi větvemi. Vyžádej si diff, testy a postup návratu. Nikdy nesdílej osobní zálohu.

## Co se změnilo oproti RC4

- Oddělené moduly [externích návrhů](app/external-work.tsx), [nativního Codexu](desktop/codex.mjs), [přizpůsobení](app/personalization.tsx) a [šablony](handoff-template.mjs). Hlavní stránka narostla z 4 910 na 4 922 řádků. Schéma úložiště zůstalo stejné. Velký společný stav projektů zůstává dluhem.
- Návrhy pracují s vybranými soubory nebo textem dokumentu. Validace v core.ts hlídá cílové id, revizi, cestu a jednoznačnost. Přijetí je oddělené od předání i od přečtení odpovědi. Nový výstup může být dokument nebo sada souborů. Formát se omezuje na podporované operace.
- Codex CLI běží po potvrzení v prázdné dočasné složce. Zadání dostává přes standardní vstup. VibeDesk vyžaduje ChatGPT, omezuje prostředí, vyžádá režim jen pro čtení, vypne shell, vyhledávání a další nástroje. Přijímá textové události a výstup podrobuje stejné kontrole jako ruční import. Důvěryhodná instalace CLI je nutná. Aplikace sama nezaručuje izolaci libovolného programu v PATH.
- Přizpůsobení pracuje offline. Při sestavení se kontroluje doplnění verze a commitu. V archivu bez Gitu a bez metadat je revize výslovně neznámá. Do promptu se automaticky nepřenášejí data projektu, relace ani chat. Export .md a .txt zachová i ruční úpravy. Filtr rozpoznává běžné formáty tajemství, nikoli libovolný osobní údaj.
- Router navazuje na existující index, historii, výběr podle náročnosti, kontextu, rychlosti, schopností a měření. Přidává váhu programovacím modelům, podpoře nástrojů při plánování a čerstvě hlášené nulové kvótě. Standardní přepnutí zkouší nejvýše tři různé dvojice služby a modelu v jedné trase. Neúspěšný díl se může poslat znovu, hotové dávky zůstávají. Nejde o transparentní pokračování jediného streamu napříč službami.
- FREE ONLY a Local zůstávají v chatu. EXISTING SUBSCRIPTION vede přes potvrzovaný desktopový úkol Codexu, DEVELOPMENT používá samostatný souhlas s prototypem NVIDIA. PAID je blokované i na serveru. Pět libovolně zaměnitelných tras v jednom přepínači není implementováno. Router neumí automaticky požádat Plus o plán a předat ho dál jiné službě bez uživatele.

## Poskytovatelé a cena

Ověřeno 23.–24. 12. 2026 UTC. [Podrobný přehled tarifů, kontextu, autentizace, limitů, podmínek a regionální dostupnosti](VIBEDESK_4.1_PROVIDERS.md) obsahuje postupy připojení. Neúplné informace jsem nepoužil jako doklad bezplatnosti.

| Cesta | Co je doložené | Co zůstává otevřené |
|---|---|---|
| [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13673) + [Qwen](https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF) | Skutečné generování v API a chatu v Chromiu bez klíče, bez poplatku za dotazy | Windows a počítač příjemce s reálnými vahami. Ollama a LM Studio mají simulovaná API. |
| [ChatGPT a Codex](https://developers.openai.com/codex/auth/) | Oficiální CLI rozpoznáno v prázdném profilu. Ruční přenos, procesní a UI testy | Živá úloha přes konkrétní Plus, kompatibilita Windows CLI a stav kreditů |
| [Groq](https://console.groq.com/docs/rate-limits) | Vlastní klíč, kontrola katalogu, ruční Playground. SDK ukazuje GPT-OSS | Bez záruky nulové fakturace se inference neodemyká. Modely, limity a příslušnost účtu k Free neověřeny. |
| [NVIDIA Build](https://build.nvidia.com/explore/discover) | Živý veřejný katalog včetně Ultra, Lightning a Super VL. Vývojové SSE a volitelný druhý model testovány simulací. | Katalog nedokládá klíč ani kvótu. Bez důkazu parametrů nepředpokládáme schéma, maximální okno nebo nárok na produkci. |
| [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | 10 000 Neurons denně na Free, reset o půlnoci UTC. Katalog účtu přes token s omezením na čtení. | Workers Paid účtuje přesah. Generování blokované. Skutečný účet a práva tokenu neověřeny. |
| [Gemini API](https://ai.google.dev/gemini-api/docs/available-regions) | ČR je uvedena. Kontrola klíče a vypnuté fakturace zůstala zachována. | Google OAuth nepovoluje automaticky Gemini. Skutečný projekt neověřen. |
| [Gemini CLI](https://github.com/google-gemini/gemini-cli#readme), [Antigravity](https://antigravity.google/docs/cli/headless), [Claude](https://claude.ai/) | Ruční zadání i import. Bezplatný individuální přístup Gemini CLI přešel 18. 6. 2026 do Antigravity. | agy může automaticky spustit příkazy. Přímé napojení bez zajištěných omezení neaktivováno. Claude Free nedokládá nárok na API. |
| [OpenRouter](https://openrouter.ai/api/v1/models) | Živý katalog, kontrola cen a maximální cena nula. Zachován OAuth. | Konkrétní důvod uživatelovy 429 bez hlaviček a odpovědi serveru nelze určit. |

Diagnostika rozlišuje denní a minutový limit, omezení provozovatele, přetížení, vyčerpanou a neznámou kvótu. Zpracovává Retry-After a časy obnovení OpenRouteru. Další klíč stejného účtu nemusí změnit limit. Kontroly klíčů, katalogů a minulých výsledků nejsou prezentovány jako úspěšný nový dotaz.

## Živé benchmarky

Použity výhradně smyšlené údaje. Veřejný linuxový runner spustil ověřený llama.cpp b13673 na CPU, lokální Next server a jediný povolený model. Načtení vah kontrolovalo licenci Apache 2.0 a SHA-256. Volání šla přes přihlášenou relaci VibeDesku do /api, režim ASK, SSE, okno 8 192 a čtyři vlákna. Časy zahrnují zpracování vstupu a celé odpovědi. Nejde o čas prvního tokenu. Každý model měl jeden průchod. Výsledky nelze vydávat za test účtu Plus ani za model zabudovaný ve Windows.

[1,5B v CI](https://github.com/Krystof570/vibedesk/actions/runs/51457650629) · [7B v CI](https://github.com/Krystof570/vibedesk/actions/runs/51551791555) · [cílená oprava a skutečný chat](https://github.com/Krystof570/vibedesk/actions/runs/51554396663) · [měření](docs/v4.1/mereni) · [výstupy 1,5B](docs/v4.1/qwen-1.5b) · [výstupy 7B](docs/v4.1/qwen-7b) · [zpřesněné náhrady](docs/v4.1/opravy)

| Úloha | Qwen 1,5B · s / výstupní tokeny | Qwen 7B · s / výstupní tokeny | Praktický výsledek |
|---|---:|---:|---|
| A · klinika Javor | 38,66 / 713 | 149,52 / 919 | 1,5B vynechal funkční formulář. 7B zobrazil dva vstupy, přepnutí změnilo jen cenu a tlačítko. Tři navigační cíle chybí. Rezervace pouze volá alert, v náhledu bez viditelného potvrzení. |
| B · cena a jméno | 4,84 / 31 | 47,07 / 38 | 1,5B hledal cenu na 4 místech a chybějící jméno. U 7B byla cena dvakrát a Javor třikrát. Nejednoznačné náhrady byly správně odmítnuty. |
| C · CRM | 38,02 / 738 | 127,15 / 812 | Oba dodaly tři soubory. 1,5B chybí filtr. 7B používá prompt a destruktivní filtr, chybí editace. Po kliknutí a vymazání filtru nebyl v sandboxu přidán řádek. Uložení funkčního záznamu neprokázáno. |
| D · předávací dokument | 57,54 / 1 100 | 57,81 / 368 | 1,5B skončil na limitu. 7B dodal editovatelnou strukturu, vlastníky, rizika i tabulku. Po načtení zůstal obsah zachován. Export obou souborů obsahuje ve Word XML tabulku a název Javor. Jazyk potřebuje redakci. |
| D2 · datum | 6,66 / 29 | 21,57 / 29 | 1,5B obrátil směr změny. 7B navrhl správný směr, ale 12. ledna bylo dvakrát. Aplikace zápis odmítla. |
| E · restart serveru | 27,73 / 450 | 65,86 / 190 | 1,5B vyčerpal délku. 7B pojmenoval renderClients i addClient a navrhl kontrolu uložených dat. Původní zdroj CRM byl po restartu výslovně přiložen. |

Obě šestice měly HTTP 200 a konec přenosu. U 1,5B byl konec generování dvakrát vynucen délkou. Celkem 173,45 s a 3 277 vstupních / 3 061 výstupních tokenů proti 468,98 s a 2 904 / 2 356 u 7B. Zpřesnění spotřebovala dalších 338 / 165 tokenů. Žádná kvóta placeného rozhraní se nečerpala. Místní model vyžaduje vlastní výkon a elektřinu.

**B a D po upřesnění.** Model dostal přesně vybrané celé řádky z dřívějšího výstupu a pokyn zachovat formátování. Za 23,13 s upravil řádek h1 a zobrazenou cenu, za 12,33 s poslední větu dokumentu. Přehrání v UI doplnilo lokální id, revizi a cestu, obsah náhrad neměnilo. U obou návrhů prošly diff, odmítnutí beze změny, přijetí s přesnou shodou celého výsledku a Zpět s přesnou shodou originálu. [Protokol](docs/v4.1/mereni/upravy.txt). Rozsah byl záměrně úzký. Další výskyty v JavaScriptu, titulku či tabulce zůstaly původní. Přepnutí jazyka proto může cenu opět přepsat. Plná konzistence webu ani dokumentu není splněna.

**E přímo v chatu.** Skutečná lokální odpověď byla zastavena po přijetí textu „Správa kontaktů“. Po načtení stránky se odeslal nový požadavek, 7B odpověděl „JAVOR“ a odpověď přežila další načtení. Test ověřil právě dvě místní volání. Nedokládá automatické doplnění zbytku zastavené věty. Reálné vyčerpání cloudové kvóty a přechod mezi účty zkoušeny nebyly.

### Snímky ze skutečného běhu

| Živý chat po zastavení | Následující živá odpověď |
|---|---|
| ![Zastavený stream](docs/v4.1/stop.png) | ![Skutečná odpověď](docs/v4.1/answer.png) |
| **Náhled kliniky ze 7B** | **Náhled CRM ze 7B** |
| ![Klinika](docs/v4.1/A.png) | ![CRM](docs/v4.1/C.png) |
| **Oprava ceny a nadpisu** | **Změna věty v dokumentu** |
| ![Rozdíl HTML](docs/v4.1/B-diff.png) | ![Rozdíl dokumentu](docs/v4.1/D-diff.png) |

Další důkazy obsahují [přepnutí jazyka](docs/v4.1/jazyk.png), [dokument](docs/v4.1/D.png), [odmítnutou náhradu](docs/v4.1/B-odmitnuto.png), [přizpůsobení offline](docs/v4.1/prizpusobeni.png), [ruční předání testovacího JSON](docs/v4.1/predani.png) a [Windows s místní složkou](docs/v4.1/windows/preview.png).

## Regrese, simulace a výkon

Node 24.22.3 a čisté npm ci. Prošly lint, strict TypeScript, produkční sestavení, 124/124 automatizovaných testů a 96/96 scénářů Chromium. Původních 92 scénářů včetně pro.spec.ts, Business Workspace a změn režimu proběhlo odděleně od čtyř nových. Po změně manifestu jsem zopakoval sestavení a sedm vybraných testů s výsledkem 7/7. Ty se do součtu nepřičítají podruhé.

Reálný prohlížeč ověřil export promptu při vypnuté síti, izolaci textu konverzace a potvrzení či odmítnutí importu. Simulované byly odpovědi cloudových API, chyba 429, přepnutí poskytovatele, chybějící konec streamu, ověření fakturace Gemini, NVIDIA a výběr náhradního modelu, katalog Cloudflare a Google OAuth. Kontrola příkazu Codex v čistém profilu s CLI 0.172.0-alpha.2 skutečně nalezla program bez přihlášení. [Samostatný procesní test](checks/codex-process41.mjs) použil náhradu CLI a ověřil vstup, oddělené prostředí, odmítnutí API klíče, povolení, zastavení, chybu limitu i odmítnutí nástroje. Přístup k cizím přihlašovacím údajům nebyl potřeba.

**Srovnání na témže linuxovém stroji.** [Stejný skript](checks/final-load.mjs) s pevnými odpověďmi, samostatnými produkčními sestaveními a novými profily, postupně RC4 a 4.1. Časy zahrnují Playwright a uložení dat, model neměří. Jeden pár průchodů nestačí pro závěr o příčině rozdílů.

| Ukazatel | [RC4](docs/v4.1/mereni/perfrc4.json) | [4.1 RC1](docs/v4.1/mereni/perf41.json) |
|---|---:|---:|
| Automatizované testy / Chromium | 119 / 92 | 124 / 96 |
| Živé generování ověřené v daném auditu | žádné | 2 velikosti téže rodiny přes llama.cpp |
| Chat, 50 výměn, medián / P95 | 143 / 290 ms | 201 / 315 ms |
| ZIP, 100 souborů | 592 ms | 683 ms |
| 100 změn projektu, medián / P95 | 397 / 823 ms | 328 / 504 ms |
| 20 zápisů při 4× pomalejším CPU, medián / P95 | 232 / 538 ms | 222 / 620 ms |
| Halda JS po úklidu, start / nejvíc / konec | 6,6 / 13,9 / 13,1 MiB | 6,9 / 13,9 / 13,1 MiB |
| Celkem | 63,13 s | 55,70 s |

Chat a import v tomto srovnání zpomalily. P95 na pomalejším CPU se zhoršil o 82 ms. Přepínání projektů bylo rychlejší. [První samostatný běh 4.1](docs/v4.1/mereni/prvni-beh.json) trval 67,11 s a vykázal P95 chatu 321 ms. Původní audit RC4 uváděl 347 ms. Pro další práci je vhodné měřit více průchodů a zmenšit objem zápisu při každé změně. [Postup reprodukce](TESTING.md).

## Windows, zabezpečení a web

- [První Windows sestavení](https://github.com/Krystof570/vibedesk/actions/runs/51552933385) a [finální běh tagu](https://github.com/Krystof570/vibedesk/actions/runs/51554518998) prošly. Druhý běh nainstaloval veřejnou RC4, založil testovací profil, provedl aktualizaci a ověřil projekt i rozepsanou práci. Obsazený port byl odmítnut bez připojení k cizímu serveru. Po pádu serveru zůstal koncept zachován. Ověřen šifrovaný trezor s testovacími daty, otevření projektu, interaktivní náhled, neúspěšný zápis, návrat po restartu a odinstalace.
- Obě kontroly npm audit hlásily 0 známých zranitelností. Gitleaks 8.30.1 prohledal zdrojový strom, historii a přírůstek proti RC4. Šest starších shod ve vzorovém projektu ze 2.1 patří položkám pool.key vytvořeným přes crypto.randomUUID() ve studio.ts. V přírůstku nebyl nález. Windows před vydáním samostatně zkontroloval zabalený spouštěč, server a nepovolené soubory. Kontrola nezaručuje naprostou bezpečnost ani neřeší podpis vydavatele.
- Před zveřejněním se shodovaly tag, cílový commit, velikosti, SHA-256 z Windows runneru, kontrolní součty v konceptu a údaje GitHubu pro všechny tři soubory. GitHub označuje vydání jako předběžné. Po zveřejnění jsem stáhl všechny tři soubory přes veřejné URL, porovnal každý bajt s konceptem a aktualizoval [manifest stahování](desktop/distribution.json).
- [Opakovaný test veřejných souborů na čistém Windows](https://github.com/Krystof570/vibedesk/actions/runs/51555981540) prošel včetně obou startů, kontroly hashů, trezoru, restartu a odinstalace. První okno instalované aplikace za 636 ms při součtu pracovních sad 458 MiB, Portable za 21,01 s při 467 MiB. U tagu 637 ms a 26,11 s. [Audit RC4](FINAL_AUDIT_REPORT.md) uvádí u opakovaného běhu 624 ms a 19,81 s. Jednotlivé stroje i mezipaměť se liší. Čas prvního okna není čas do plné interaktivity. [Snímek ochrany neuložené práce](docs/v4.1/windows/verejna-verze.png).
- Web je sestaven včetně aktualizované stránky /desktop. GitHub pro revizi manifestu hlásí úspěch automatických sestavení Vercelu [vibedesk-32](https://vercel.com/krystof570/vibedesk-32/A3YnpKMCFytZtwuFpDPd45bqGd5d) a [vibedesk-christmas-gift](https://vercel.com/krystof570/vibedesk-christmas-gift/2XPhdqsLjmZgFo2aUjFKjZ8iE7Lt). Jsou to odkazy do správy nasazení. Přímá adresa testovací instance cílového projektu vibedesk-40 nebyla k dispozici. Živý Google login a odhlášení na takovém náhledu neověřeny. Povolené účty ani nastavení OAuth jsem neměnil. [Stávající produkci](https://vibedesk-40-krystof570.vercel.app) jsem nepřepínal. Stažení 4.1 je nyní jisté přes GitHub Releases. Pro Vercel použij revizi s novým manifestem nebo novější, pak samostatnou návratovou adresu a zkoušku povoleného i odmítnutého účtu.

## Hodnocení a doporučení

Stupnice je expertní posouzení výsledků tohoto běhu. 1 znamená nepoužitelné, 5 vyžaduje častou pomoc a 10 by vyžadovalo opakovaně doloženou spolehlivost v cílové konfiguraci.

| Oblast | Body z 10 | Důvod |
|---|---:|---|
| Místní živé generování | 7 | Prošlo API i UI. Instalace vah a rychlost CPU omezují pohodlí. |
| Využití ChatGPT Plus | 5 | Užitečné předání s kontrolou, skutečná úloha přes účet příjemce chybí. |
| Připojení a router | 6 | Lepší omezení výběru a chyby. Přepnutí mezi reálnými cloudovými účty nebylo ověřeno. |
| Vizuální kvalita webu | 3 | Chybějící sekce, základní vzhled, neúplný překlad. |
| Funkčnost CRM | 2 | Selhalo vytvoření záznamu, editace chyběla, filtr přepisuje zdrojová data. |
| Přesnost úprav | 7 | Nejednoznačné návrhy zastaveny a upřesněné náhrady přesné. Související výskyty potřebují další práci. |
| Dokumenty | 7 | Editace, změna, tabulka a obnova doloženy. Jazyk a soulad termínů vyžadují kontrolu. |
| Pokračování | 6 | Obnova a nový požadavek fungují. Nelze slíbit pokračování napříč účty bez ztráty kontextu. |
| Personalizace | 8 | Funguje offline, má metadata i export. Úprava samotné aplikace závisí na další práci externí AI. |
| Stabilita a ochrana dat | 8 | Úspěšný upgrade a zotavení. Velké zápisy, nepodepsané binárky a lokální zálohy jsou rizikem. |
| Webová připravenost | 7 | Sestavení a scénáře prošly, cílový živý OAuth zatím chybí. |

**Před předáním** bych na počítači příjemce ověřil jednu reálnou odpověď, cílenou změnu, odmítnutí a restart. Pokud stroj místní model nezvládá, nejjednodušší zůstává ruční předání do ChatGPT. Provoz dalších API za 0 Kč nelze obecně zaručit. Bezpečné výchozí nastavení proto nevynucuje registraci ani fakturaci.

## Identifikace

- Výchozí RC4 `dcf4acf8dd876fad2899e191673ce3bfe0cd0c95`.
- Kód tagu [v4.1.0-rc.1](https://github.com/Krystof570/vibedesk/tree/v4.1.0-rc.1) je `82aae64f9aeb2adb3b0b107f1f54016e1f1829fc`.
- Poslední commit kontrolovaný před zápisem reportu a současně revize stránky stahování je [1c868de1ea158a3ad2ae693947105b458f09367b](https://github.com/Krystof570/vibedesk/commit/1c868de1ea158a3ad2ae693947105b458f09367b).
- [Poslední commit pracovní větve včetně reportu](https://github.com/Krystof570/vibedesk/commits/release/v4.1-ai-connectivity) lze zjistit i příkazem `git rev-parse HEAD` v aktuální větvi.
