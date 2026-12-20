# VibeDesk 2.0 Advanced Intelligence & Autonomous Workspace

Kandidát `2.0.0-rc.1` navazuje na VibeDesk 1.7 z commitu `fa9a1f4`. Vývoj probíhá ve větvi `release/v2.0-advanced-intelligence`. [Výchozí report 1.7](VIBEDESK_1.7_REPORT.md)

## Fáze 1 · režimy, modely a rozpočet

Instant používá přímý postup a pro obyčejnou otázku omezuje výstup. Thinking před odpovědí vyžaduje kontrolu předpokladů a může použít střední úroveň uvažování tam, kde ji model skutečně nabízí. Deep Work rozšiřuje stávající frontu. Po jednorázovém souhlasu pokračuje po uložených krocích s omezením počtu požadavků, tokenů a pokusů o opravu. Jednotlivé role využívají instrukce a existující fáze. Samostatná volání vznikají podle potřeby kroku.

Router porovnává zaznamenané výsledky úloh stejného typu, rychlost, uvažování, ceny a podporované parametry. Stav nezískává body za marketingové názvy. Neznámá vzdálená cena zůstává blokována. Automatický běh používá FREE ONLY. LM Studio přibývá jako volitelný lokální adaptér na pevné adrese, pouze pro explicitně povolené modely. Skutečná lokální inference LM Studio čeká na ověření.

Ověřeno na katalogu OpenRouteru. Endpoint vrátil 392 položek, z nich 15 s nulovou ceníkovou sazbou. Nemotron 3.5 Super VL Free byl při skutečném požadavku omezen denní kvótou, HTTP 429 a Retry-After 15 234 s. Požadavek neměl vykázané tokeny ani náklady. Gemini, Groq, NVIDIA a Hugging Face byly prověřeny z oficiální dokumentace. Bez ověření konfigurace konkrétního účtu zůstávají ceny jejich vzdálených modelů neznámé.

[OpenRouter](https://openrouter.ai/docs/api/reference/limits) · [Gemini](https://ai.google.dev/gemini-api/docs/openai) · [Groq](https://console.groq.com/docs/rate-limits) · [NVIDIA](https://docs.api.nvidia.com/nim/reference/llm-apis) · [Hugging Face](https://huggingface.co/docs/inference-providers/en/pricing) · [Ollama](https://docs.ollama.com/openai) · [LM Studio](https://lmstudio.ai/docs/developer/openai-compat/models)

Čistá instalace, lint, typecheck a build prošly. Vitest 63/63. Tři cílené Playwright testy prošly, včetně řízeného Deep Work s přesně dvěma simulovanými AI požadavky.

## Fáze 2 · konverzace a původ kontextu

Krátký navazující pokyn může použít otevřenou aplikaci, poslední přijatý výsledek nebo jednoznačně pojmenovanou položku. VibeDesk místně vybere omezený úryvek s revizí. Před odesláním ukáže názvy vybraných zdrojů. Pokud mezi několika položkami chybí jednoznačný cíl, požádá o upřesnění bez volání AI. Příkaz „Vrať poslední změnu“ používá stávající historii a je vratný přes Znovu.

Důležité věty uživatele mimo běžné okno chatu lze vrátit do kontextu doslova v samostatném znakovém rozpočtu. Použitá místa jsou dohledatelná podle čísla zprávy a v dialogu Kontext se dají vypnout. Plány dál drží původní požadavky zvlášť. Vyhledávání a výběr úryvků běží místně, starší interní odpovědi a rozpracované přenosy se k novému zadání nepřidávají.

Šest cílených scénářů Playwright prošlo. Ve 30 výměnách se simulovaným poskytovatelem zůstalo první přesné pravidlo dohledatelné a historie se obnovila po reloadu. Změna stylu z krátkého pokynu proběhla po vyžádání souhlasu. Následný návrat neposlal další AI požadavek.

## Fáze 3 · vícestránkový náhled a skutečné vizuální podklady

V izolovaném náhledu fungují odkazy mezi místními stránkami, kotvy, přepínač stránky a relativní styly a skripty včetně podadresářů. Přesun souboru zohledňuje statické odkazy mezi stránkami. Diagnostika uvádí chybějící cíle. Náhled nezískal síťový přístup, cookies ani přístup k hostitelským souborům. Formulář v regresním scénáři ověřuje místní vstup a výsledek.

Místní kontrola měří přetečení, přítomnost hlavního nadpisu, popisky formulářových polí, alternativní text a kontrast u měřitelných jednobarevných textů. Odlišuje měření DOM od vyhodnocení skutečného snímku. Dva vybrané screenshoty se v prohlížeči spojí do jednoho JPEG s označeným pořadím. Externímu modelu se odešlou až po potvrzení jednoho požadavku. Ověřen je skutečný přenos dvojice snímků v prohlížeči se simulovanou odpovědí Vision. Modelový úsudek v této relaci zůstává k ověření.

Deep Work spouští dostupné skutečné kontroly izolovaného návrhu při otevření schvalovacího dialogu. Kontrola je založená na chování nebo stavu DOM. Živý náhled při přesunu obsahu po odstranění diagnostiky čeká na vykreslení rodičovského rozvržení. Při opravě zdroje zůstává poslední platný náhled k dispozici.

## Fáze 4 · praktické benchmarky

| Benchmark | Výsledek a rozsah ověření |
| --- | --- |
| A · Vícestránkový web | Referenční Dentivis jsem otevřel a vizuálně zkontroloval ve skutečném desktopovém a mobilním Chromium. VibeDesk prošel technickou kontrolou dvou stránek, relativních stylů, navigace, validace formuláře, izolace a měřitelného rozložení na testovacích datech. Vlastní web ordinace a deset navazujících změn čekají na dostupný živý model. [Zadání a hodnoticí kritéria](docs/v2.0/CLINIC_BENCHMARK_CS.md) |
| B · Firemní aplikace | Scénář Business Workspace se simulovanou odpovědí ověřil skutečný náhled, rozpočet, přehled, lokální uložení, cílené opravy a export. Živé vytvoření komplexní firemní aplikace zůstává neprovedené. |
| C · 30 výměn | Skutečný prohlížeč se simulovaným poskytovatelem znovu našel původní doslovné pravidlo z první zprávy a zobrazil jeho zdroj. Po načtení zůstala historie dostupná. Navazující cílená změna aplikace prošla schválením, návrat proběhl bez AI. |
| D · Přerušení a změna modelu | Simulovaná odpověď HTTP 503 po uložení první dávky. Po obnovení stránky se práce dokončila s výslovně vybraným adaptérem LM Studio v simulaci. Odeslal se pouze požadavek na chybějící soubor. Oba dříve uložené soubory zůstaly dostupné a kliknutí v dokončeném náhledu změnilo text tlačítka. |
| E · Kancelářské výstupy | Kontrola deseti přesných úprav dokumentu s 6 004 slovy a 12 tabulkami, okolního obsahu, historie a exportu. Další regresní scénáře ověřily DOCX, PDF, vzorce XLSX, přepočet grafu a editovatelný text a pořadí snímků PPTX. Provedené kontroly pracují s místními a simulovanými daty. |
| F · 1.7 proti 2.0 | Obě verze prošly stejnými 30 vstupy ve skutečném Chromium s přehrávanými odpověďmi. Ve finálním kontextu měla 1.7 13 zpráv a 435 znaků bez prvního pravidla. Verze 2.0 měla 13 zpráv a 603 znaků včetně přesného pravidla. Naměřené časy celého scénáře byly přibližně 13,3 s a 17,4 s při souběhu s dalšími testy. Jde o čas prohlížečového scénáře. Párová měření modelové kvality, živých tokenů, počtu oprav a vizuálního výsledku jsou otevřená. |

Dlouhý simulovaný stream pokračoval přes obnovení stránky. Scénář skončil po 64,5 s s funkčním náhledem, zachovaným rozpracovaným výstupem a bez duplicitního požadavku nebo vyskakovacího dialogu. Test návratu z chybného do platného náhledu prošel v celé sadě i ve 25 samostatných opakováních včetně kliknutí v opravené aplikaci.

Jediný ověřený živý požadavek na generování v této relaci zastavil denní limit OpenRouteru. Trval přibližně 0,38 s a poskytovatel nevrátil počty tokenů ani účtovanou částku. Simulace nevyvolaly inference u externího poskytovatele. Živá inference GPT 6.2 Sol a živé hodnocení snímků zůstávají bez ověření.

Snímky z běžícího VibeDesku ukazují pracovní prostředí a kontrolu technického testovacího projektu. Finální snímky vygenerovaného webu ordinace vzniknou při živém benchmarku A. [Světlé rozhraní](docs/v2.0/inteligence-desktop.jpg) · [Tmavé mobilní rozhraní](docs/v2.0/inteligence-mobil.jpg) · [Kontrola náhledu](docs/v2.0/kontrola-nahledu.jpg)

## Fáze 5 · instalace a hranice vydání

První spuštění vede k připojení AI, FREE ONLY, vytvoření nebo importu projektu a záloze. Spouštěč `Spustit-VibeDesk.cmd` je doplněný o `Nastavit-AI.cmd`, který otevře serverový konfigurační soubor a zachová jeho stávající obsah. Společný místní spouštěč na Linuxu vrátil HTTP 200 s produkční stránkou. Windows 10 a 11 nebyly k dispozici pro živou instalaci. [Postup instalace](DEPLOYMENT_GUIDE.md)

GitHub, internetové a kancelářské nástroje dál využívají stávající validaci, oprávnění a ruční potvrzení externích zápisů. Release větev byla odeslána do soukromého repozitáře. Zápis z GitHub nástroje samotného VibeDesku se v tomto vydání živě neprováděl.

Stav automatizace má dvě otevřené části. Posouzení screenshotů vyžaduje, aby uživatel přiložil skutečné snímky a povolil odeslání. Celý cyklus automatického pořízení snímku, kritiky a opakovaného přepracování designu zatím vyžaduje obsluhu uživatelem. Výzkum a některé specializované činnosti používají dosavadní nástroje a instrukce. Rozšíření všech rolí na jednotné autonomní plánování napříč nástroji zůstává otevřené. Katalog poskytovatele uvádí kapacitu a ceny podle dostupných metadat. Pokud poskytovatel neposkytne zůstatek kvóty, VibeDesk zobrazí známý limit a dobu do dalšího pokusu z odpovědi.

## Závěrečné ověření a nasazení

| Kontrola | Výsledek |
| --- | --- |
| Čistá instalace závislostí v pracovním stromu 2.0 | `npm ci` prošlo, po něm se v metadatech pouze zvýšilo číslo vydání. |
| Lint, TypeScript, produkční build | Vše prošlo. |
| Vitest | 64/64 včetně všech 61 předchozích testů. |
| Playwright | 59/59 včetně všech 53 předchozích testů. |
| Opakování regrese undo | 25/25 pokusů. |
| `npm audit --omit=dev` | 0 nalezených zranitelností. |
| Kontrola soukromého Preview | Produkční úvodní stránka HTTP 200 u serveru. Portál bez přihlášení HTTP 401. Stav API potvrdil verzi a commit níže. Přihlášení nastavilo cookie s `HttpOnly`, `SameSite=Strict` a `Secure`. Chat bez přihlášení HTTP 401, cizí původ HTTP 403, placený model v režimu FREE ONLY HTTP 403, neznámý model HTTP 404. |
| Kontrola zdrojů před nahráním | V indexovaných souborech žádný nález podle vzorů přístupových údajů a hodnot lokálně nakonfigurovaných tajemství. |

Soukromý Codex Preview na portu 3000 provozuje VibeDesk `2.0.0-rc.1` z commitu `bd13bd53c99acbeb1da08417e842a22ae3154e80`. Tento report je samostatný dokumentační commit nad nasazeným zdrojem. [Pracovní větev](https://github.com/Krystof570/vibedesk/tree/release/v2.0-advanced-intelligence)
