# Přihlášení do VibeDesk Web přes Google

Google může na webu doplnit přihlášení heslem. Desktop se při místním používání přihlašovat nemusí. Přihlášení do VibeDesku nepřipojuje Gemini API ani předplatné Google.

## 1. Připrav veřejnou adresu HTTPS

Použij stálou HTTPS adresu vlastního webu nebo izolovaného Preview. Na této adrese musí uživatel vidět VibeDesk. Do `DESK_ORIGIN` přepiš přesný origin bez koncového lomítka. Pro ukázkový origin `https://desk.example.invalid` je callback `https://desk.example.invalid/api/google/callback`.

## 2. Vytvoř webový OAuth klient

1. V Google Cloud Console vytvoř nebo vyber projekt a otevři **Google Auth Platform**.
2. V **Branding** vyplň název VibeDesk a požadované kontaktní údaje. V **Audience** nastav uživatelskou skupinu. Pokud je aplikace External v režimu Testing, přidej příjemce i mezi **Test users**. Google může požadovat ověření domény.
3. V **Clients → Create client** zvol **Web application**. Do **Authorized redirect URIs** vlož přesně `https://TVOJE-ADRESA/api/google/callback`. Pokud konzole žádá **Authorized JavaScript origins**, přidej shodný origin bez cesty. Aplikace požaduje pouze `openid email`.
4. Zkopíruj Client ID a Client secret do tajných proměnných webového projektu. [Vytvoření OAuth klienta](https://console.cloud.google.com/auth/clients) · [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)

## 3. Nastav proměnné prostředí webu

| Proměnná | Hodnota |
| --- | --- |
| `DESK_ORIGIN` | Přesný origin HTTPS, ke kterému patří callback |
| `DESK_PASSWORD` | Dlouhé náhodné heslo pro záložní přihlášení, nejméně 16 znaků |
| `DESK_SESSION_SECRET` | 32 náhodných bajtů v hexadecimálním zápisu, 64 znaků |
| `DESK_GOOGLE_CLIENT_ID` | Client ID webového klienta s koncovkou `.apps.googleusercontent.com` |
| `DESK_GOOGLE_CLIENT_SECRET` | Client secret webového klienta |
| `DESK_GOOGLE_ALLOWED_EMAILS` | Přesné e-mailové adresy schválených účtů oddělené čárkami |

Na Vercelu nastav proměnné v odpovídajícím prostředí, například **Preview**, a nasaď znovu stejný commit. Tajné údaje nedávej do veřejných proměnných, kódu ani chatu. Bez úplné konfigurace se tlačítko Google nezobrazuje.

## 4. Ověř nové přihlášení

1. V odkazu na nový web klikni na **Přihlásit přes Google** a schval ověřený účet ze seznamu.
2. Ověř, že neschválený účet skončí českou chybou a že **Přihlásit heslem** stále funguje.
3. Připoj vlastní API klíč v nově přihlášeném pracovním prostoru. Vyzkoušej jeho odstranění a nové přihlášení. Webové klíče končí s touto relací.
4. Existující projekt můžeš přenést pomocí zálohy mezi původní relací a Google účtem. Každý účet používá vlastní místní IndexedDB. Při změně seznamu povolených adres je potřeba Google relace vytvořit znovu.

Účty Google používají vlastní AI klíče a případné vlastní dočasné připojení GitHubu. Sdílené serverové klíče a správcovské integrace patří k záložnímu přihlášení heslem. Na sdíleném zařízení používej samostatné profily prohlížeče, protože osoba s přístupem k profilu může číst jeho místní úložiště.
