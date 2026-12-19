# Trvalý provoz VibeDesku 1.3

## Windows bez hostingu

1. Stáhni zdrojový ZIP 1.3, rozbal ho do vlastní složky a nainstaluj Node.js 24 LTS. V adresáři musí být package.json a Spustit-VibeDesk.cmd. Při instalaci z Git bundle použij postup níže.
2. Pro práci s vlastními dokumenty lze začít rovnou. Pro AI zkopíruj .env.example jako .env.local. Nastav DESK_PASSWORD na alespoň 16 náhodných znaků a vlož vlastní OPENROUTER_API_KEY. Na localhostu ponech DESK_ORIGIN prázdný. Klíče nepatří do chatu, Git historie ani zálohy.
3. Dvakrát klikni na Spustit-VibeDesk.cmd. Při prvním spuštění nainstaluje uzamčené závislosti a sestaví projekt. Po hlášení Ready otevři http://127.0.0.1:3000/. Pro ukončení použij Ctrl+C v otevřeném okně. Pokud je port obsazený, nastav před spuštěním VIBEDESK_PORT. Při změně adresy přenes data přes Nastavení.
4. Po změně .env.local server zastav a spusť znovu. Pro novou verzi rozbal novou složku a použij stejnou adresu a profil. Předem stáhni zálohu JSON z Nastavení. Záloha není šifrovaná.
5. Bez internetu pracují místní editory s již nainstalovanými závislostmi a běžícím serverem. AI, GitHub, Vercel a vyhledávání potřebují připojení. Lokální Ollama může pracovat po stažení modelu bez internetu. V Edge nebo Chrome lze podle nabídky prohlížeče otevřít instalaci stránky jako aplikace. Manifest má samostatné okno. Pro otevření stránky potřebuješ běžící VibeDesk, protože aplikace nemá offline cache.

Na Linuxu nebo macOS odpovídají prvnímu spuštění `npm ci`, `npm run build` a `npm run start:local`. Spouštěč je záměrně vázaný na 127.0.0.1. Na Windows je ověřena syntaxe dodaného postupu a stejný Node server pod Linuxem. Samotný soubor CMD nebyl v tomto prostředí spuštěn na Windows.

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
