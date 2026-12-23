# Build a provoz VibeDesk Desktop

Desktop sdílí Next.js aplikaci, editor, data, náhledy, dokumenty a AI router s webem. Electron spouští zabalený Next.js server lokálně. Jeden frontend a stejný formát exportu slouží oběma verzím. Lokální server potřebuje Node runtime dodaný s Electronem a jeden místní TCP port.

Electron byl vybrán kvůli jednoduchému zabalení stávajícího Node serveru a stejné verzi Chromium pro editor a testy. Tauri 2 by vyžadovalo balení a správu samostatného Node sidecaru, přenos lokálních oprávnění a ověření každého systémového WebView. Electron má větší instalátor.

## Windows x64

1. Na Windows s Node 24 spusť `npm ci`.
2. Pro instalátor spusť `npm run build:desktop`. Pro druhý spustitelný soubor bez instalace přidej `-- --portable`.
3. Soubory jsou v `.desktop-build/dist`. Balíček sestavuj z čistého checkoutu a po sestavení zkontroluj, že neobsahuje konfiguraci, profily ani klíče.
4. Spusť instalátor a VibeDesk otevři z nabídky Start. Přenosná verze se otevře přímo. Obě verze zachovávají místní práci v uživatelském profilu Electronu.
5. Ověř SHA-256 pomocí `Get-FileHash .\SOUBOR.exe -Algorithm SHA256` a porovnej údaj na stránce stahování nebo v `SHA256SUMS.txt`.

GitHub Actions používá standardní Windows runner ve veřejném repozitáři. Sestaví instalátor, provede tichou instalaci do dočasného adresáře a spustí desktopový Playwright test. Tag `v4.0.*` spouští build. Pokud existuje odpovídající draft GitHub Release, úspěšný workflow ověří SHA-256 a přidá soubory do draftu. Veřejné vydání vyžaduje kontrolu skutečných artefaktů a zveřejnění draftu. [Workflow](.github/workflows/desktop-windows.yml)

Instalátor je bez digitálního podpisu VibeDesku. SmartScreen může zobrazit upozornění. SHA-256 ověřuje shodu s publikovaným souborem. Pro budoucí vydání použij stejný distribuční kanál a ponech uživatelský profil. Před aktualizací lze vyexportovat zálohu. Aplikace sama aktualizaci neinstaluje.

## Místní modely a složky

Přes **Nástroje Pro → Správa AI** vyhledej modely v Ollamě, LM Studio nebo místním serveru kompatibilním s OpenAI na pevném portu 11435 (llama.cpp). Desktop používá adresu `127.0.0.1` a porty 11434, 1234 a 11435. Před povolením ověř, že služba model spouští pouze místně a vzdálené směrování má vypnuté. VibeDesk nestahuje modely. Režim Local vybírá pouze připojené místní modely.

Přes **Projekty → Otevřít místní složku** naimportuj pracovní kopii podporovaných zdrojů a obrázků. U vlastní důvěryhodné složky můžeš v systémovém dialogu povolit také kontrolu změn Gitem. U cizích projektů zvol **Pouze otevřít kopii**. Výsledné soubory můžeš exportovat do ZIP. Editory, diff, historie a undo pracují nad kopií. Pro živé změny ve zdrojovém adresáři použij vlastní editor a výsledek přenes po kontrole. VibeDesk záměrně neprovádí commit, push ani mazání na disku.

Místní projekty po aktualizaci zůstávají na stejné lokální adrese uložené v profilu. Pokud port obsadí jiný program, uvolni jej. Náhodná změna adresy by otevřela jiné úložiště prohlížeče.

## Nativní smoke test

Test `desktop/smoke.mjs` ověří okno, přihlášení z desktopového procesu, omezené IPC, import místní složky, interaktivní stránku v náhledu a otevření uloženého projektu po restartu. Hodnota `VIBEDESK_ELECTRON` je cesta ke skutečnému spustitelnému souboru. Při vývoji lze po `npm run prepare:desktop` spustit Electron s `VIBEDESK_ELECTRON_APP=.desktop-build/app`. Balíček pro Linux není součástí tohoto vydání.

## Artefakty a důvěra

Stahování na stránce `/desktop` používá skutečný tag vydání a rozměr a SHA-256 publikovaného souboru z `desktop/distribution.json`. Aktualizuj ho po získání a ověření kandidátských souborů z GitHub Releases. Kód poskytování stávajících projektů a účtů na webu používá samostatné nastavení Vercelu.
