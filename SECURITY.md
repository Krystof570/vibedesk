# Zabezpečení a hranice důvěry

V 1.4 může uživatel zapnout ukládání hodnot pro jeden izolovaný náhled. Náhled má `sandbox="allow-scripts"` a vlastní omezenou mapu. Při startu obdrží pouze hodnoty svého projektu a aplikace. Změny rodič přijme z odpovídajícího okna s neprůhledným původem a identifikátorem konkrétního rámce. Rodič sám určuje klíč úložiště, ověřuje formát a odmítá více než 64 položek nebo 64 000 serializovaných bajtů. Volitelné údaje lze vymazat přímo v náhledu. JavaScript aplikace má přístup ke svým hodnotám, proto do nich neukládej tajemství hlavního pracovního prostoru.

Funkční kontrola předává selektor, případné jedno kliknutí a očekávaný text. Příjemce zpracuje pouze tyto hodnoty v rámci. Výsledek vychází z DOM nedůvěryhodné aplikace. Pro bezpečnost, správnost více scénářů nebo nezávislé ověření použij vnější testovací nástroj. Kompilace a vykonání kódu zůstávají v prohlížeči.

VibeDesk je pro jeden důvěryhodný účet a vlastní profil prohlížeče. Přihlášení chrání serverové služby. IndexedDB, historie i zálohy jsou nešifrované. Osoba s přístupem k profilu může data číst i bez přihlášení. Na sdíleném zařízení použij oddělený profil, šifrování disku a uzamykání systému.

- Sdílené klíče a tajemství instalace patří do serverového prostředí. Vlastní AI klíče lze přidat v přihlášené relaci. Pro externí služby je potřeba DESK_PASSWORD o alespoň 16 znacích. Použij náhodné heslo a HTTPS. Podpis cookie používá HMAC, platnost osm hodin, HttpOnly, SameSite Strict a Secure při nastaveném HTTPS původu. Odhlášení maže místní cookie. Změna hesla zneplatní staré podpisy.
- API kontroluje Origin, JSON a délku do 800 000 bajtů. Bez DESK_ORIGIN povolí jen odpovídající localhost nebo 127.0.0.1. Veřejný katalog OpenRouteru nevyžaduje klíč. Přihlášení má nejvýše osm pokusů a přihlášená relace má samostatný limit 60 chatových požadavků za minutu na proces. U více instancí nebo restartů to nestačí. Před hostingem přidej stálé omezení na vstupu a ochranu celé instalace.
- Server ověřuje model před generováním. U OpenRouteru vyžaduje explicitní nulové sazby a omezuje cenu směrování. U Gemini a místních modelů používá vlastní ověření povolené konfigurace. FREE ONLY odmítá placené i cenově neověřené volby. Nabídka bezplatných modelů a jejich kvóty se mohou měnit.
- Do AI přechází poslední část historie, souhrn, instrukce, dotaz a ručně vybraný kontext. Do historie patří také dřívější odpovědi s kódem. Filtr citlivých řetězců je heuristický. Ověř celý kontext včetně soukromých zdrojů a pravidla nakládání s daty u konkrétního poskytovatele. Text AI není potvrzení změny. Operace musí projít schématem, kontrolou cíle a revize a ručním schválením. Importuj jen vlastní důvěryhodné zálohy.
- GitHub používá na serveru samostatný fine-grained token. Zápis je omezen na nový ref s náhodným názvem, bez force push, merge a mazání. Zkontroluj také automatizace cílového repozitáře, které může nová větev nebo PR spustit. Nikdy nezadávej token do pole pro repozitář.
- Markdown nevykresluje surové HTML. Kód běží až po zapnutí náhledu v iframe s allow-scripts bez allow-same-origin, bez formulářových odeslání, vyskakovacích oken a oprávnění k navigaci rodiče. CSP omezuje síť. Konzole přijímá text pouze od tohoto okna. Sandbox není virtuální stroj. Nechrání proti vyčerpání CPU či paměti ani proti všem možnostem navigace uvnitř rámce. Nezkoušej v něm úmyslně škodlivý kód.
- Import má limit 8 MB, archivy 24 MB deklarovaných dat a 1 500 položek, PDF 150 stran, záloha 80 MB. ZIP čte textové soubory pod 200 kB a vynechává podezřelé cesty. Limity neřeší všechny poškozené soubory ani paměťovou náročnost. Zkontroluj výsledky a nevěř vzorcům z neznámých zdrojů.

Při úniku ihned zruš klíče, změň heslo, zkontroluj spotřebu a aktivitu repozitářů. Chyby hlásit vlastníkovi soukromě bez klíčů a dat.

## Doplnění 1.1

Při výpadku stavového API ve 3.2 je místní režim dostupný na localhostu a 127.0.0.1. Hostovaná verze čeká na ověření přístupu. Serverové služby vyžadují odpovídající relaci. Klient při kolizi revize úložiště odmítne přepsat práci jiné karty. Obnova používá uložený text, výběr a původní dotaz. Před opakováním zkontroluj, zda je lze předat zvolenému modelu.

Rámec má pouze allow-scripts. Objekt localStorage uvnitř je dočasná mapa konkrétního rámce. Nezprostředkuje profil ani data rodiče. Místní událost submit neotevírá síťové odesílání formulářů. Návrh exportu CSV nebo JSON z tohoto rámce vyžaduje kliknutí v rodiči a má limit milion znaků. Obsah generovaného CSV může mít nebezpečné vzorce, otevírej ho jako text. Nikdy nevkládej produkční osobní údaje do neprověřené ukázky AI.

## Připojení GitHubu z panelu

Volitelný fine-grained token se předává jen přihlášenému serveru přes stejný původ. Před připojením server ověří účet na GitHubu. Drží jediné dočasné připojení v paměti procesu, spojené s konkrétní podepsanou relací. Uvolní ho při odpojení v Nastavení, odhlášení, vypršení relace, nahrazení připojení či restartu. Odpojení token na GitHubu nezneplatní. V prostředí s více procesy použij serverové GITHUB_DESK_TOKEN. Mimo localhost je nezbytné HTTPS. Nezadávej token do chatu, který průběžně ukládá koncept do IndexedDB.

Přímý příkaz spustí pouze čtení a kontrolu změn. Zápis vyžaduje samostatné potvrzení uživatele a shodu základní revize. Návrhy modelu samy nevolají publish. Vytvoření větve může spustit GitHub Actions. Před potvrzením ověř viditelnost a obsah včetně případných klíčů.

## Rozšíření 1.2

- API poskytovatelů má seznam povolených služeb na serveru. Pro Custom může pouze správce nastavit základ HTTPS. Přesměrování se odmítají. Samotné HTTPS nevylučuje interní adresu, proto v hostovaném prostředí přidej síťová omezení. Ollama používá pevný loopback a výslovný seznam místních modelů. Správce musí ověřit, že konkrétní instalace nepoužívá cloud.
- Server ověřuje cenu u OpenRouteru, v bezplatném režimu posílá nulové cenové stropy. U jiných vzdálených adaptérů vyžaduje příznak povolené platby, protože cenu nezná. Stav souhlasu v UI a místní rozpočty nenahrazují finanční limit účtu. Modely s nespolehlivými metadaty nemusí být dostupné.
- Jednorázová příloha Vision putuje s poslední zprávou. Server přijme jen omezený datový řetězec JPEG pro deklarovaný obrazový model OpenRouteru. Nikde nestahuje uživatelskou URL. Před odesláním vymaž citlivé údaje z obrazu. Model může obsah obrazu zopakovat v uložené odpovědi.
- Znalosti, paměť, data z rámce, GitHubu, Wikipedie a logů jsou nedůvěryhodný text. Útočný pokyn může model zmást. Kontroluj obsah před odesláním i změny v diffu. Výběr prvku vyžaduje aktivní režim, odpovídající okno, neprůhledný původ a omezenou zprávu. Rámec nemůže spustit Auto Debug ani vzdálený zápis. Vizuální koncept ukládá Markdown, při vložení se používá prostý text.
- Průzkum kontaktuje jediný pevný host a načítá úvod podle číselného ID. Vercel vyžaduje přihlášení, serverový token a pro odeslání výslovné schválení. Povoleny jsou jen vybrané statické typy souborů s index.html a bez adresáře api v kořeni. Použij vyhrazený projekt bez build či instalačních příkazů, tajemství a automatických integrací. Ochranu Preview nastav přímo na Vercelu. Filtr klíčů v souborech a logu nepokrývá všechny formáty.

## Vydání 1.3

API počítá skutečné UTF-8 bajty požadavku, včetně těla bez Content-Length, a odpovědi nastavují no-store. Kontrola ceny platí na serveru. OpenRouter vyžaduje katalogovou nulovou cenu a používá cenové stropy. Gemini vyžaduje ověření modelu a projektu s vypnutou fakturací. Místní model musí pocházet z výslovného seznamu správce a běžet s vypnutým cloudem.

Agent pracuje jen s přiděleným projektem, bezplatným požadavkem, kontrolou cíle a revize a nastavenými mezemi požadavků, tokenů a pokusů. Automatické zápisy vyžadují souhlas člověka na začátku a vytvářejí bod obnovy. Pro externí zápisy zůstává samostatný potvrzovací panel. Vstupní tokeny se odhadují konzervativně podle velikosti. Skutečný kontext a náklady ověřuj přehledem poskytovatele.

Kompilace TSX používá esbuild-wasm ve workeru a pracovní kopii zdrojů. Resolver povoluje relativní místní cesty a vestavěné React moduly. Výstup běží teprve v neprůhledném iframe s allow-scripts. Preview CSP omezuje síť, rámec nemá stejného původu a zaměstnání workeru neprovádí npm install. Složité nebo škodlivé výpočty mohou vytížit CPU či paměť. Pro velké projekty je potřeba užší procesní izolace.

Průzkum směruje žádosti na předem známou Wikipedii nebo volitelný Brave Search. Klíč Brave je serverový. Výsledné adresy se zobrazují jako odkazy, server je nestahuje. Zdroje mohou klamat a model může následovat jejich text. Každý webový dotaz může být účtovaný, proto aktivace vyžaduje vědomou serverovou konfiguraci a potvrzení v aplikaci.

Při přenosu do nové instalace měj odděleně zdrojový archiv, nešifrovanou zálohu profilu a serverová tajemství. Přístupová a kapacitní omezení jednoho procesu nenahrazují nezávislou ochranu hostované aplikace.

## Stabilizační aktualizace 1.3.1

Před odesláním textu poskytovateli nebo na GitHub se vedle vzorů klíčů kontroluje také výskyt skutečně nastavených hodnot. Z GitHubu se nenačítají binární soubory ani text s rozpoznaným tajemstvím. Chyby poskytovatele se převádějí na omezenou zprávu bez interních metadat. Filtr nemůže zaručit rozpoznání upravených, zakódovaných nebo neznámých údajů. Před potvrzením vždy zkontroluj diff.

GitHub zápis je svázán s prověřenou viditelností repozitáře, přesnou revizí větve a uloženým návrhem změn. Současný druhý zápis do téhož repozitáře je v procesu odmítnut. Návrh AI na smazání místního souboru vyžaduje ruční potvrzení a přesný obsah jeho aktuální revize.

## Release Candidate 1.3.2

Chyby SSE přenášejí normalizovaný stav a dobu čekání. Surová metadata ani hlavičky poskytovatele se nepředávají klientovi. Profil prohlížeče uchovává jen čas konce čekání pro daného poskytovatele. Při selhání místního úložiště se čekání udrží v otevřené kartě.

Po odpovědi GitHub 401 dočasný token zanikne a panel umožní znovu připojit účet. Serverový token obnov v `.env.local` a restartuj server. Zápis vyžaduje konkrétní větev a kontroluje také text názvu commitu na známé tajné hodnoty.


## Kontroly projektového agenta 1.5

- Každá dávka obsahuje přesně plánované cesty, výsledný návrh vzniká až po statické kontrole. Model nemůže vybrat existující objekt pro zápis z generátoru nového projektu. Úpravy stávajících aplikací dál vyžadují kontext, kontrolu revize a schválený rozsah.
- Izolované funkční testy používají omezené selektory a akce a prázdné dočasné úložiště. Odpověď rámce se ověřuje přes zdroj okna, neprůhledný původ a identifikátory relace a požadavku. Kód aplikace běží v prohlížeči v `sandbox="allow-scripts"` s CSP. Výsledek poskytovaný samotným rámcem slouží k diagnostice chování. Oprávnění nebo externí zápisy z něj nevznikají.
- Navržené testy i jejich výsledky mají při přípravě opravy roli dat. Odeslání kontextu se řídí stávajícím potvrzením. Rozpracované soubory mohou obsahovat soukromá data uživatele a jsou součástí čitelné místní zálohy.

## 1.6 · Index, kontext a vícekrokové úpravy

- Indexace a hledání probíhají v prohlížeči. Výchozí index neodesílá celý projekt. Importovaný zdroj, jeho řetězce a deklarace se předávají jako podklad. Server blokuje hodnoty konfigurovaných citlivých údajů.
- Poznámky v paměti jsou oddělené podle projektu. Výběr poznámek kontroluje typické formáty přístupových údajů i řádky s názvy citlivých hodnot. Obsah záloh má stejnou ochranu jako místní data uživatele.
- Editační úkol je vázaný na existující položku a revizi. Každý krok přijímá doslovné náhrady v plánované cestě. Před potvrzením zůstává pracovní verze ve frontě. Naplánovaný krok nemůže získat oprávnění k externím zápisům z textu zdroje, diagnostiky nebo testu.
- Kontroly modulů se provádějí staticky. Funkční scénáře běží ve stávajícím neprůhledném sandboxu. Výsledky kontroly slouží k diagnostice a neudělují oprávnění.

## Vlastní klíče a směrování v 3.3

- Prohlížeč předává klíč pouze přihlášenému serveru na stejném původu. Po ověření se ukládá do samostatné časově omezené cookie s autentizovaným šifrováním AES-256-GCM. Cookie je `HttpOnly`, `SameSite=Strict`, pro HTTPS `Secure`, omezená na `/api` a vázaná na podepsanou relaci a poskytovatele. Hostovaná instalace vyžaduje samostatný `DESK_SESSION_SECRET`. Místní proces bez tohoto nastavení používá klíč v paměti, takže jeho restart klíče odpojí.
- Klíče se nevkládají do chatu, IndexedDB, localStorage ani exportu. Odpověď serveru obsahuje výsledek ověření, nikoli hodnotu klíče. Adaptéry používají přihlašovací údaje jako autorizaci k API s pevnou adresou. Vstup s rozpoznaným tajemstvím API odmítne. Relay filtruje přesnou hodnotu klíče a propouští omezená pole telemetrie.
- Odpojení nebo odhlášení maže cookie z prohlížeče. Platnost dříve zkopírovaných šifrovaných cookies končí s podpisem relace. Pokud je přístup ohrožen, zneplatni klíč u poskytovatele a změň `DESK_SESSION_SECRET` pro ukončení všech spojení instalace.
- Vercel standardně nesdílí serverové AI klíče s uživatelem. Samostatná volba `DESK_SHARE_SERVER_AI=1` je určena pro soukromý test. Google ověřuje vazbu klíče na stejný projekt, u něhož se čte stav fakturace. Neznámý stav Gemini, Groq a dalších komerčních služeb blokuje generování. OpenRouter vedle katalogové ceny posílá i nulový cenový strop.
- VibeDesk odděluje limity přihlášení, katalogu, ověření klíčů a chatu. Zpětný odstup je v paměti instance i v běžícím prohlížeči. Více instancí Vercelu nesdílí stav odstupu, poskytovatel dál vynucuje vlastní kvótu. Údaje různých lokálních projektů jsou oddělené v aplikaci, lidé na sdíleném zařízení potřebují vlastní profily prohlížeče.

## VibeDesk Desktop a OAuth 4.0

- Desktopový server naslouchá na loopbacku. API vyžaduje tajný token vytvořený pro jedno spuštění a kontrolu původu. Privilegované změny trezoru ovládá další token, který Electron rendereru nepředává. Autorizace Webu dál používá podepsané relační cookie a původ požadavku.
- IPC nabízí pevný seznam operací, kontroluje hlavní rámec a původ, odděluje Node od rendereru a používá sandbox. Náhled zůstává v neprůhledném rámci. Aplikace z rendereru přijímá cestu ke složce pouze přes systémový dialog. Import odmítá symlinky, hardlinky, skryté soubory, jména zařízení a nepovolené cesty. Aplikace neupravuje původní adresář. Git smí číst stav pouze po potvrzení v systémovém dialogu pro vybranou složku s vlastním adresářem .git. Externí fsmonitor, hooky a automatické dotahování objektů jsou vypnuté. Filtry důvěryhodného repozitáře stále mohou spustit pomocné programy, proto u cizích složek ponech výchozí volbu Pouze otevřít kopii.
- Trezor používá Electron safeStorage a šifrovaný soubor uživatele. Windows používá DPAPI. Linuxový fallback basic_text je odmítnutý, klíče pak zůstávají v paměti procesu. Poškozený existující trezor aplikace nepřepíše. Změny trezoru se zapisují pomocí dočasného souboru a přejmenování ve stejném adresáři.
- OpenRouter OAuth používá oficiální endpoint, jednorázový návratový kód, krátkou platnost, stav a S256 PKCE. Tok je vázaný na přesnou přihlášenou relaci. Klíč se ukládá do stejných šifrovaných cookies jako ručně ověřený klíč. Odpojení v aplikaci jej odstraní z relace. Skutečné odvolání klíče lze provést u OpenRouteru.
- Desktop pro lokální katalog používá výhradně pevné loopback porty. Při povolování uživatel potvrzuje skutečně místní provoz. Vzdálený vlastní katalog odmítá DNS jména a vnitřní, rezervované nebo smyčkové IP adresy. Přesměrování se neprovádí. Vzdálené vlastní generování je blokované.
- Windows balíček lze ověřit podle SHA-256 v nezávislém distribučním kanálu. Vydání nepoužívá automatickou instalaci aktualizací. Nepodepsaný instalátor může zobrazit upozornění Windows.

### Přihlášení Google na webu

Přihlášení vyžaduje přesný HTTPS origin, explicitní seznam povolených e-mailů a platnou konfiguraci klienta. Návrat používá šifrovaný tok s OAuth stavem, S256 PKCE a nonce. Podepsaný ID token se ověřuje proti Google JWKS, vydavateli, klientovi, platnosti a ověřené adrese. Aplikace uchovává jen vlastní podepsanou relaci. Google přístupové a obnovovací tokeny se neukládají. Po změně seznamu jsou dřívější Google relace neplatné.

Lokální IndexedDB účtů Google mají vlastní jména odvozená z ověřené identity. API klíče zůstávají v cookies vázaných na podepsanou relaci. Dočasné GitHub tokeny patří konkrétní relaci a zůstávají v paměti instance. Google účty nedědí sdílené klíče ani oprávnění k serverovému nasazení.
