# Trvalý provoz VibeDesku

## Vánoční vydání na Vercelu

Hostovaná varianta se otevírá přímo v prohlížeči. Pro ověření kandidáta 3.2 použij větev `release/v3.2-final-polish`. Pro návrat máš větve `release/v3.1-advanced-intelligence` a `release/v3.0-christmas`. Produkční adresu přepni po ověření kandidáta podle tohoto postupu. Před nasazením ověř, že plán Hobby odpovídá účelu projektu a jeho aktuálním kvótám.

1. Na Vercelu zvol Next.js, kořen repozitáře, Node.js 24, instalaci `npm ci` a build `npm run build`.
2. Připrav stálou HTTPS adresu. V produkčním prostředí nastav `DESK_ORIGIN` přesně na tuto adresu bez koncového lomítka. Přidej vlastní náhodné `DESK_PASSWORD` o délce alespoň 16 znaků. FREE ONLY platí pro všechny modely.
3. Pro AI přidej serverový `OPENROUTER_API_KEY` a na účtu ověř dostupnost bezplatných modelů a kvótu. Klíč vlož přímo do nastavení projektu a připoj ho pouze k potřebnému prostředí. Pro první spuštění stačí jeden poskytovatel. K otevření editorů externí klíč nepotřebuješ.
4. Pro kontrolu původu sestavení nastav `VIBEDESK_RELEASE` na skutečný Git SHA nasazení nebo ho předej jako proměnnou při sestavení. Po změně nastavení vytvoř nové nasazení. Nastav ochranu nasazení a omezení požadavků podle tarifu a ověř přístup zamýšleného uživatele. Limity uvnitř procesu se mohou mezi instancemi lišit.
5. Z čistého profilu na druhém zařízení otevři stálou adresu. Přihlas se, ověř štítek **FREE ONLY** a pošli krátký požadavek vybranému bezplatnému modelu. Po obnovení stránky ověř uložený dokument. Projekty a chaty jsou uložené v prohlížeči pro danou adresu. Pro přenos použij zálohu.

Kontrolu produkčního buildu spusť z kořene repozitáře. Testovací proces potřebuje přístup na ověřovanou adresu a stejné `DESK_PASSWORD` načtené bezpečně do prostředí. Při nastaveném `VIBEDESK_RELEASE` porovnává hlášenou revizi. `VIBEDESK_REQUIRE_AI=1` ověří přítomnost poskytovatele.

```sh
VIBEDESK_REQUIRE_AI=1 node checks/deployment-smoke.mjs https://vibedesk.example.com
```

Kontrola ověřuje stránku, kompilátor náhledu, odmítnutí nepovoleného původu, přihlášení, vlastnosti cookie a vypnutí placených požadavků. Živé volání modelu prověř samostatně podle [TESTING.md](TESTING.md). Jestli host chrání nasazení přihlašovací bránou, ověř tuto bránu i ručně jako zamýšlený uživatel.

Až projde ověření, nastav ve **vánočním projektu** na Vercelu produkční proměnnou `VIBEDESK_URL` na stálou adresu a znovu ho nasaď. Před termínem ověř, že přání stále zůstává uzamčené. Až to časový zámek dovolí, ověř tlačítka **Spustit VibeDesk** a **Zkopírovat odkaz** z čistého profilu. Při potížích vrať předchozí nasazení v rozhraní Vercelu a ověř, že odpovídá původní adresa.

## Windows bez hostingu

1. Přihlas se na GitHubu, otevři větev `release/v3.0-christmas` a vyber **Code → Download ZIP**. Rozbal ji do vlastní složky, například `Dokumenty\VibeDesk`. Nainstaluj Node.js 24 LTS včetně npm. Ve složce hledej `package.json` a `Spustit-VibeDesk.cmd`. [Node.js](https://nodejs.org/)
2. Dvakrát klikni na **Spustit-VibeDesk.cmd**. První spuštění potřebuje internet pro instalaci uzamčených závislostí a sestavení. Po hlášení `Ready` otevři `http://127.0.0.1:3000/`. S Windows konzolí pracuj jako běžný uživatel. Pro ukončení stiskni Ctrl+C v okně spouštěče.
3. Dokumenty a editory fungují ihned. Pro AI dvakrát klikni na **Nastavit-AI.cmd**. Otevře místní `.env.local` v Poznámkovém bloku a případně ho vytvoří ze šablony. Nastav vlastní náhodné `DESK_PASSWORD` o délce alespoň 16 znaků a `OPENROUTER_API_KEY`. `DESK_ORIGIN` ponech prázdný. Ulož, restartuj VibeDesk a přihlas se. FREE ONLY je výchozí. Složka zůstává připravená na další spuštění.
4. Při obsazeném portu nejdřív zkus otevřít původní adresu, protože tam může běžet stejný VibeDesk. Jestli port používá jiný program, uvolni ho. Pokud potřebuješ jiný port, otevři Příkazový řádek ve složce VibeDesku, spusť `set VIBEDESK_PORT=3001` a pak `Spustit-VibeDesk.cmd`. Každá kombinace adresy, portu a profilu má vlastní projekty. K přechodu použij zálohu.
5. Bez internetu pracují místní editory s již nainstalovanými závislostmi a běžícím serverem. AI, GitHub, Vercel a vyhledávání potřebují připojení. Lokální Ollama může pracovat po stažení modelu bez internetu. V Edge nebo Chrome lze podle nabídky prohlížeče otevřít instalaci stránky jako aplikace. Manifest má samostatné okno. Pro otevření stránky potřebuješ běžící VibeDesk, protože aplikace nemá offline cache.

### Lokální model

V Ollama nejprve stáhni lokální model a ověř jeho identifikátor ve vlastním rozhraní. V konfiguraci nastav `OLLAMA_ENABLED=1` a přesný identifikátor v `OLLAMA_LOCAL_MODELS`. V LM Studio spusť lokální server na výchozím portu 1234. Nastav `LMSTUDIO_ENABLED=1` a zkopíruj skutečný identifikátor načteného lokálního modelu do `LMSTUDIO_LOCAL_MODELS`. Pokud jsi na místním serveru povolil ověření, použij `LMSTUDIO_API_KEY`. Po restartu zvol poskytovatele v **Nástroje Pro → Poskytovatelé AI**. Výkon závisí na paměti počítače a načteném modelu.

### Zástupce na ploše

V Průzkumníku klikni pravým tlačítkem na `Spustit-VibeDesk.cmd`. Ve Windows 11 vyber **Zobrazit další možnosti**. Pak zvol **Odeslat → Plocha (vytvořit zástupce)**. Zástupce můžeš přejmenovat na **VibeDesk**. Po přesunu aplikace do jiné složky vytvoř zástupce znovu.

### Oprava instalace

Opětovné spuštění obnoví chybějící závislosti, změněný balík nebo nedokončené sestavení. Při poškození souboru, který je stále na disku, otevři Příkazový řádek v dané složce a spusť `Spustit-VibeDesk.cmd --repair`. Spouštěč znovu nainstaluje balíčky a postaví aplikaci. `.env.local` zachovává a web používá stále stejný původ. Při chybě `npm ci` zkontroluj internet a výstup v konzoli, potom spusť stejný příkaz znovu.

### Aktualizace a obnova dat

1. V běžícím VibeDesku dokonči práci a počkej na stav **Uloženo lokálně**. Otevři **Nastavení → Stáhnout zálohu**. Celý pracovní prostor je v JSON souboru. Ulož ho do vlastní chráněné složky, protože obsahuje čitelná data.
2. Ukonči starý server. Rozbal novou verzi vedle původní. Přenes vlastní `.env.local` jako samostatný soubor a spusť novou verzi. Otevři stejnou adresu ve stejném profilu Chrome nebo Edge. VibeDesk použije stejná uložená data.
3. Při přechodu na jiný počítač, profil nebo port použij **Nastavení → Obnovit zálohu** a vyber JSON. Než obnovu potvrdíš, stáhni zálohu cílové instalace. Pro přenos jediného projektu slouží export a import v nabídce Projekty.
4. Při návratu ke staré verzi zastav novou a spusť původní ze staré složky. Pro návrat dat použij zálohu vytvořenou před aktualizací.

### Checklist pro Windows 10 a 11

- [ ] Čistý uživatelský profil a ZIP rozbalený do složky s mezerami v názvu. Při prvním spuštění s Node.js 24 LTS konzole ukáže `Ready`.
- [ ] V Chrome nebo Edge vytvoř dokument. Restartuj server a ověř, že se otevře stejný projekt bez nové instalace.
- [ ] Spusť druhou kopii a ověř hlášení obsazeného portu. První kopie musí dál odpovídat.
- [ ] Přeruš sestavení v testovací kopii nebo spuštění vyzkoušej s chybějícím `.next/BUILD_ID`. Ověř opakované sestavení a funkčnost `--repair`.
- [ ] Připoj vlastní klíč OpenRouteru. Ověř přihlášení a odešli krátký požadavek s FREE ONLY.
- [ ] Stáhni zálohu, spusť novou verzi ve stejném profilu a ověř stávající projekty. Potom ji obnov v odděleném testovacím profilu.
- [ ] Zapni automatické kroky, spusť vícesouborovou aplikaci s fiktivními daty a počkej na nejméně jednu uloženou dávku. Zastav generování, obnov stránku a pokračuj ze stejného úkolu.
- [ ] V diffu vyzkoušej případnou navrženou sadu. Po přijetí ulož v editoru nejméně dva vlastní testy. Jeden z nich ať kontroluje, že aplikace zachová hodnotu po restartu náhledu.


Na Linuxu prošel společný Node spouštěč včetně prvního a druhého startu, obsazeného portu, obnovy sestavení a chyby instalace. Průchod CMD ve skutečných Windows čeká na výše uvedený checklist. Ruční postup pro Linux nebo macOS je `npm ci`, `npm run build` a `npm run start:local`. Spouštěč naslouchá na `127.0.0.1`.

## Hostované možnosti

| Varianta | Cena a omezení | Vhodnost |
|---|---|---|
| Vlastní počítač | Žádný hostingový paušál. Provoz závisí na počítači, diskové kapacitě a tarifu AI. | Doporučená varianta pro dárek. Po vypnutí počítače se fronta zastaví. |
| Vercel Hobby | Bezplatná kvóta pro osobní nekomerční využití podle podmínek účtu. Fluid Compute Node může na Hobby běžet nejvýše 300 sekund na funkci a umí streamovat. Rozpočet VibeDesku je 270 s včetně přenosu od modelu, katalog má vlastní limit. | Možné pro krátké jednotlivé kroky po konfiguraci ochrany přístupu. Proces a dočasný GitHub token nemusí přežít další volání. Trvalý worker vyžaduje jiné řešení. |
| Render Free | Uspává po 15 minutách bez provozu a lokální disk je pomíjivý. Bezplatný plán má kvóty, které je potřeba ověřit v účtu. | Zkušební provoz s HTTPS a další ochranou. Pro okamžitou odezvu a dlouhodobý worker je vhodnější vlastní Node server. |
| Osobní Codex Preview | Přístup přes přihlášený cloudový portál. Relace může usnout a prostředí skončit. | Kontrola projektu v této relaci. |

Zdroje ověřené 19. prosince 2026. [Vercel Hobby](https://vercel.com/docs/plans/hobby), [limity funkcí](https://vercel.com/docs/functions/limitations), [Render Free](https://render.com/docs/free).

### Nastavení hostingu

Na samostatném stroji spusť Node 24, `npm ci` a `npm run build`. V produkci ponech Node za HTTPS reverzní proxy. Na proxy zakaž ukládání a buffering pro SSE, nastav timeout v souladu s aplikací, uzamkni přístup a použij nezávislé omezení požadavků na přihlášení a API. Nastav přesnou URL v DESK_ORIGIN, silné DESK_PASSWORD a serverové klíče mimo repo. Podívej se na status a TESTING.md. Vercel potřebuje import soukromého repozitáře, Next.js preset, Node 24, správné proměnné a Deployment Protection pro zamýšlený typ domény. Otestuj dostupnost i z odhlášeného profilu. Ověř nastavení účtování a ochranu projektu přímo v účtu.

Serverové proměnné se nikdy nedávají do NEXT_PUBLIC. Server neukládá soubory uživatele. Místní data a zálohy spravuje profil prohlížeče. Přenos mezi počítači používá JSON zálohu nebo export jednoho projektu. ZIP zdrojů a Git bundle slouží k obnově kódu.

Na každé instalaci lze v Nastavení zobrazit verzi balíku. Nasazení může nastavit `VIBEDESK_RELEASE` na identifikátor sestaveného Git commitu. Pro samostatný přenos volitelných hodnot náhledu použij export generované aplikace. Záloha pracovního prostoru obsahuje zdrojové soubory, chaty, dokumenty a další položky hlavního editoru.

## Obnovení Git a připojení repozitáře

```sh
git clone -b release/v1.3-christmas VibeDesk-1.3.0.bundle vibedesk
cd vibedesk
git log -8 --oneline
```

V osobním účtu GitHub otevři nebo založ **soukromý** `Krystof570/vibedesk`. Pokud vzniká nový, ponech ho prázdný, aby první větev navázala na místní historii. Uděl přístup instalaci GitHub App nebo použij vlastní autorizované přihlášení. Přidej samostatný vzdálený repozitář a ověř viditelnost.

```sh
gh auth status
gh repo view Krystof570/vibedesk --json isPrivate,viewerPermission,defaultBranchRef
git remote add github https://github.com/Krystof570/vibedesk.git
git ls-remote github
git push -u github release/v1.3-christmas
```

Odeslání předpokládá `isPrivate: true`, právo zápisu a ověřenou shodu cílové větve. Pokud cílová větev už existuje a rozchází se, nejdřív načti její historii a porovnej commity. Git 404 při ověřené identitě může znamenat chybějící repozitář nebo neudělený přístup. Konektor v této relaci viděl účet Krystof570, ale GitHub odmítl jeho oprávnění k založení a přesná cesta zůstala nedostupná.

Konfiguraci ověření fakturace Gemini a místního serveru llama.cpp popisuje [přehled poskytovatelů](docs/v2.1/PROVIDERS_CS.md).

## Izolované Preview pro 3.3

1. V samostatném projektu Vercel připoj větev `release/v3.3-multi-provider` jako Preview. Produkční větev ani doménu 3.2 neměň. Použij Node.js 24 a standardní build Next.js.
2. V prostředí **Preview** nastav `DESK_PASSWORD` na dlouhé náhodné heslo a `DESK_ORIGIN` na přesnou HTTPS adresu Preview bez závěrečného lomítka. `DESK_SESSION_SECRET` bude samostatných 32 náhodných bajtů v hexadecimálním zápisu. Volitelný `VIBEDESK_RELEASE` nastav na ověřený commit.
3. Pro dárkovou instalaci ponech `DESK_SHARE_SERVER_AI=0`. Kompatibilní serverové klíče lze výslovně povolit v odděleném soukromém testu pomocí `DESK_SHARE_SERVER_AI=1`. Tajemství zadávej do konfigurace projektu Vercel. Pro vlastní klíč nového uživatele stačí průvodce uvnitř VibeDesku.
4. Při ověřování Gemini použij read-only oprávnění pro `apikeys.keys.getKeyString` a čtení stavu fakturace u povoleného Google projektu. Pro krátký test použij `GEMINI_VERIFICATION_TOKEN`. Pro obnovování tokenů může správce nastavit služební účet přes `GEMINI_VERIFIER_SERVICE_ACCOUNT` s těmito minimálními oprávněními. Aktivuj příslušná rozhraní Google Cloud. Zdroj přesného klíče je `projects/ČÍSLO/locations/global/keys/ID`. Jeden výchozí lze nastavit přes `GEMINI_KEY_RESOURCE`. Pro další schválené projekty lze zdroj zadat na kartě Gemini. [API Keys](https://docs.cloud.google.com/api-keys/docs/reference/rest/v2/projects.locations.keys/getKeyString) · [Cloud Billing](https://docs.cloud.google.com/billing/docs/reference/rest/v1/projects/getBillingInfo)
5. Ověř přesné URL pomocí `VIBEDESK_REQUIRE_PERSONAL_KEYS=1 node checks/deployment-smoke.mjs https://TVÉ-PREVIEW` s bezpečně načteným heslem. V prohlížeči vyzkoušej první přihlášení, ověření vlastního klíče, jeden malý požadavek a následné odstranění klíče. Klíče nesdílej v chatu ani v záznamu testu.

Bezplatný režim blokuje Gemini při chybě ověření, vypršení přístupu nebo aktivní fakturaci. Groq je pouze diagnostický. Nechávej výchozí režim ochrany Preview a nad rámec ochrany VibeDesku používej hostitelský limit přístupů. Po změně adresy Preview uprav `DESK_ORIGIN` a znovu nasaď stejný commit.

## Web 4.0 a distribuce Desktopu

Pro Web použij nový izolovaný Preview projekt, výchozí Next.js build a stávající proměnné pro heslo, origin a bezpečné ukládání klíčů. OAuth OpenRouteru používá návratovou adresu přesného `DESK_ORIGIN` a ověřenou přihlášenou relaci. Stávající produkční adresu 3.2 používej jako zálohu.

Desktopový artefakt publikuje správce jako samostatnou položku GitHub Releases. Webová stránka `/desktop` odkazuje na vydaný soubor s ověřenou velikostí a SHA-256. Pro změnu verzí použij postup v [návodu k sestavení Desktopu](DESKTOP_BUILD_GUIDE.md). Ke spuštění samotného Desktopu příjemce nepotřebuje Vercel ani GitHub účet.

Google OAuth můžeš zapnout na vlastním HTTPS webu pomocí vyhrazeného OAuth klienta a seznamu schválených e-mailových adres. Zachovej `DESK_PASSWORD` pro zálohu. Přesná návratová adresa a ověření jsou v [návodu k přihlášení Google](GOOGLE_LOGIN_GUIDE.md).
