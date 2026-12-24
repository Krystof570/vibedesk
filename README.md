# VibeDesk 4.1 · Web a Desktop

[První projekt s ChatGPT Plus nebo místním modelem](VIBEDESK_4.1_START.md) · [Možnosti a limity AI](VIBEDESK_4.1_PROVIDERS.md)

Pro první otevření hostované verze stačí prohlížeč. Práci s aplikací popisuje [česká příručka](USER_GUIDE_CS.md), nastavení hostingu [návod k nasazení](DEPLOYMENT_GUIDE.md) a výsledky ověření [stav vývoje](DEVELOPMENT_STATUS.md).

Osobní pracovní prostor v češtině pro jednoho uživatele. Bez klíčů lze psát dokumenty, počítat, kreslit grafy a zkoušet HTML aplikace. AI chat vyžaduje připojeného poskytovatele.

## Instalace pro Windows x64

Na [stránce vydání 4.1 RC1](https://github.com/Krystof570/vibedesk/releases/tag/v4.1.0-rc.1) stáhni **Setup.exe** pro instalaci nebo **Portable.exe** pro přenosnou verzi. Ověř původ a SHA-256 podle [návodu pro Desktop](DESKTOP_BUILD_GUIDE.md). Programy jsou nepodepsané. Před aktualizací si v nastavení ulož zálohu. Odkazy a kontrolní součty najdeš také v sestavení této větve na stránce `/desktop`. [Rozsah ověření a známá omezení](VIBEDESK_4.1_REPORT.md)

## Web ze zdrojového kódu

Potřebuješ Node.js 24 LTS, npm a aktuální Chromium nebo Chrome. Na Windows lze po stažení zdrojů použít **Spustit-VibeDesk.cmd**. Skript připraví konfiguraci, závislosti a produkční sestavení. Podrobnosti najdeš v [návodu k nasazení](DEPLOYMENT_GUIDE.md).

```sh
git clone --branch release/v4.1-ai-connectivity https://github.com/Krystof570/vibedesk.git vibedesk
cd vibedesk
```

## Vytvoření větší aplikace

1. V **Agent Studio → Pravidla běhu** zapni **Automaticky pokračovat**. Pro první pokus ponech 5 kroků, 8 požadavků a výchozí tokenový rozpočet. Pro větší zadání můžeš limity zvýšit.
2. V nabídce modelů zvol **Auto** s **FREE ONLY**. Zvol **Deep Work** a popiš funkce i očekávané chování aplikace. Větší zadání v běžném chatu použije Agent Studio. Jednoduché změny mohou zůstat v režimu Instant.
3. Po potvrzení poskytovatele sleduj plán a uložené dávky v **Agent Studio**. Při limitu nebo přerušení se vrať do stejné fronty. Použij **Pokračovat v úkolu** nebo v chatu **Najít alternativu zdarma**. Rozpracované dávky zůstávají v projektu a v jeho záloze.
4. Po dokončení otevři **Zkontrolovat změnu**. Pokud plán navrhl funkční testy, můžeš je spustit v izolovaném náhledu před přijetím. V editoru pak najdeš vlastní opakovatelné kontroly v **Náhled → Testy aplikace**. Pokud kontrola selže, můžeš nechat agenta připravit cílenou opravu návrhu. VibeDesk stejnou sadu zopakuje. Návrh potvrdíš v diffu.

## Práce s existující aplikací

1. Otevři nebo importuj aplikaci. V nabídce **Nástroje Pro → Znalosti** vyber její místní index. Hledat lze soubory, názvy symbolů i přesné výskyty včetně čísel řádků.
2. Připoj úryvek z jedné aplikace, v chatu vyber **AGENT** a popiš změny. Tím vybereš cílovou aplikaci a její aktuální revizi. Pro malou jednotlivou změnu použij **EDIT**.
3. Ve frontě sleduj dotčené soubory, body požadavků a rozpracované návrhy. Před zápisem porovnej výsledný diff a spusť testy. Pokud se aplikace mezitím změnila, vytvoř nový plán od aktuální revize.
4. V **Nástroje Pro → Znalosti → Paměť projektu** můžeš upravit účel, rozhodnutí, architekturu či preference. Sdílení vybraných poznámek s modelem se zapíná samostatně.

## Přesná úprava a kontrola aplikace

1. V editoru označ příslušný text a klikni na **Připojit výběr**. Pro jednoznačný text v celém souboru můžeš použít **Do kontextu**. V režimu EDIT napiš třeba `Změň text „Partka (Kč)“ na „Částka (Kč)“.`. VibeDesk připraví místní návrh bez požadavku na AI. V **Zkontrolovat změnu** ho porovnej a pak zvol **Přijmout**.
2. Pro změnu ve více souborech připoj všechny dotčené soubory téže aplikace. U cílených náhrad se kontroluje revize a každý původní úryvek. Změny můžeš přijmout jako jeden celek a vrátit jedním krokem v editoru.
3. V **Náhled → Kontrola náhledu** zadej selektor cíle, třeba `#soucet`, a očekávaný výsledek, třeba `20 Kč`. Volitelně zadej selektor prvku, na který se klikne před porovnáním. Po opravě lze stejnou kontrolu zopakovat.
4. Pro zachování lokálních hodnot zapni **Ukládat data náhledu** v konkrétní aplikaci. Úložiště je oddělené podle projektu a aplikace. **Vymazat data náhledu** odstraní jen tyto hodnoty. Pro přenos na jiné zařízení použij export přímo z generované aplikace.

V adresáři projektu spusť

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Otevři http://127.0.0.1:3000. Používej stejný prohlížeč, profil a adresu. Mezi localhostem a IP adresou se místní data nesdílejí. Pro produkční režim zastav vývojový server a použij `npm run build` a `npm start -- --hostname 127.0.0.1`.

## Připojení služeb

1. Zkopíruj .env.example jako .env.local. Nastav DESK_PASSWORD na náhodné heslo, alespoň 16 znaků. Přihlašovací cookie platí osm hodin. Na počítači používej vlastní profil.
2. V průvodci připojením přidej vlastní klíč z OpenRouteru. Pokyny pro Gemini a soukromé serverové klíče najdeš v české příručce. Server vynucuje FREE ONLY a modely mají vlastní limity. [Klíče OpenRouteru](https://openrouter.ai/settings/keys) · [Příručka](USER_GUIDE_CS.md)
3. Na [GitHubu](https://github.com/settings/personal-access-tokens/new) vytvoř fine-grained token s expirací pro vybrané repozitáře. Pro čtení stačí Contents Read a metadata. Pro zápis nastav Contents Read and write a Pull requests Read and write. Issues stačí Read. Vyplň GITHUB_DESK_TOKEN. Použij samostatný testovací repozitář s prvním commitem.
4. Po změně serverového prostředí restartuj aplikaci a přihlas se. Vlastní klíče ověříš přímo v průvodci. Žádné klíče nevkládej do chatu, dokumentů ani veřejných proměnných.

## Rychlý start ve verzi Pro

Otevři **Nástroje Pro → Vyzkoušet ukázkový projekt**. Business Workspace má vlastní ukázkový plán, rozpočet s výpočtem, graf a třísouborovou aplikaci Výdaje. Otevři Aplikace → Výdaje → Náhled, zadej částku a zvol Přidat. Body obnovy umožní uložit stav před experimentem.

### Připojení AI

Konfiguraci přidávej na server do `.env.local` podle `.env.example`. Po restartu a přihlášení otevři Nástroje Pro → Poskytovatelé AI. Test připojení načte katalog. U OpenRouteru navíc ověří klíč. V jednom prostředí můžeš mít více služeb. V projektu vyber aktivní službu a pak model. Pro úplné vypnutí adaptéru použij např. `GROQ_DISABLED=1`. Tlačítko Vypnout v aplikaci platí pro daný projekt.

| Služba | Konfigurace | Omezení |
|---|---|---|
| OpenRouter | OPENROUTER_API_KEY | FREE ONLY vybírá pouze z katalogu s nulovými sazbami |
| Gemini, Groq, Cerebras | GEMINI_API_KEY, GROQ_API_KEY, CEREBRAS_API_KEY | Kompatibilní rozhraní Chat Completions |
| NVIDIA NIM, OpenAI | NVIDIA_API_KEY, OPENAI_API_KEY | Přímé API je samostatné připojení |
| Ollama | OLLAMA_ENABLED=1 a OLLAMA_LOCAL_MODELS | Pouze lokálně nainstalovaná ID oddělená čárkou. Server na 127.0.0.1:11434 musí běžet na stejném stroji jako VibeDesk |
| Custom | CUSTOM_BASE_URL a CUSTOM_API_KEY | Důvěryhodný základ HTTPS včetně verze, např. končící /v1/. Požaduje models a chat/completions se SSE |

Cenu vzdálených modelů musí VibeDesk ověřit před generováním. Starý přepínač `DESK_ALLOW_PAID` ve vydání 3.0 nemá účinek. Bezplatné modely mají vlastní kvóty a omezenou dostupnost.

### Práce v projektu

- **Model a spotřeba.** V okně modelů přepni Směrování z Manual na Auto nebo na konkrétní účel. Výběr probíhá u zvolené služby. Po výpadku nabídne chat bezplatnou alternativu a další pokus spustíš sám. Spotřeba AI seskupuje skutečné záznamy za 24 hodin, 7 a 30 dní. Hvězdička značí neúplná data. Denní limity platí pro posledních 24 hodin daného projektu. Při aktivním dolarovém limitu se preventivně připouští jen bezplatné požadavky.
- **Kontext.** V nabídce Znalosti hledej slova v místních úryvcích. Vybraný úryvek otevři v Kontextu a podle potřeby povol pouze přesnou náhradu. Paměť projektu se připojuje volitelně. Předané zdroje u zprávy ukazují, co dostal model. Ověř si, jestli o ně skutečně opírá své závěry. Pro samostatný obrázek vyber Vision na OpenRouteru a použij sponku. JPEG, PNG nebo WebP do 8 MB se zmenší a převede na JPEG. Po odeslání je pro další dotaz potřeba soubor znovu přiložit.
- **Režimy.** ASK, PLAN a REVIEW pouze odpovídají. EDIT nabízí změny. DEBUG navrhuje opravu. AGENT vytvoří plán do pěti kroků. V Agent Studiu přidej úkoly po řádcích, zvol prioritu a případnou závislost. V Pravidlech běhu můžeš zapnout automatické pokračování a omezené místní zápisy. Před startem potvrď odesílání kontextu a rozsah práce. Ruční režim nadále předkládá každý návrh. Udržuj stránku otevřenou. Po návratu vyhledej úkol a pokračuj od posledního místního zápisu. U asistentů lze měnit instrukce, režim, zdroje a preferovaný model. Soubory připojené k asistentovi posílají první úryvek.
- **Body obnovy.** Pojmenuj bod a vyber, proti čemu se má porovnat. Obnovit lze obsah projektu, položku či jednotlivý soubor. Před obnovením vznikne další bod. Chaty ani fronta se nevracejí. Pro úplnou zálohu včetně historie použij Nastavení.
- **Kód.** V náhledu aktivuj Vybrat prvek, klikni na něj a zvol Předat výběr AI. Doplň změnu, odešli a porovnej výsledek. Problémy zobrazí diagnostiku a nabídnou vysvětlení, přípravu návrhu nebo Auto Debug na jeden pokus. Po přijetí změny znovu vyzkoušej upravené chování. Tlačítko Zopakovat kontrolu restartuje náhled.
- **Dokumenty a prezentace.** Vizuální úpravy ukládají rozpracovanou verzi zvlášť. Pro export nejprve použij Převést do Markdownu. Pokud se zdroj mezitím změnil, koncept zkopíruj a sluč ručně. Pro prezentaci požádej v EDIT o dokument s nadpisy oddělenými samostatnými řádky `---`. Otevři Snímky. Tlačítkem Připojit snímek AI vyber část a v Kontextu zapni přesnou náhradu. PPTX zachová editovatelné nadpisy, text a jednoduchou tabulku. Import načte texty a pravidelné tabulky v pořadí snímků.
- **Průzkum.** RESEARCH_ENABLED=1 povolí vyhledávání na české Wikipedii. Pošli veřejný dotaz, vyber úvody a ulož dokument s odkazy. Do AI se předávají jen přes další práci s kontextem.
- **GitHub a nasazení.** V panelu GitHub lze porovnat větve, zobrazit kontroly CI, převést issue na úkol a připravit dotaz na review. Oprávnění Checks Read a Issues Read přidej jen podle potřeby. Nasazení vyžaduje vlastní VERCEL_TOKEN, případně VERCEL_TEAM_ID, a existující čistě statický projekt. Před potvrzením prověř cenu, přístup k náhledu a soubory. Náhled na Vercelu může být veřejný. Tato funkce nenasazuje samotný VibeDesk.

## Krátký návod

- **Projekty** oddělují chaty, soubory i pokyny pro AI. Přes nabídku Projekty lze přepnout prostor, přidat popis, duplikovat ho nebo exportovat. Ctrl+K hledá napříč projekty. Ctrl+Enter otevře nový chat.
- **Chat** odešleš Enterem, Shift+Enter vloží řádek. Sponka importuje soubor. V Kontextu zkontroluj výběr, pokyny, historii a odhad tokenů. Připojené části platí pro další zprávy do odebrání nebo změny chatu. Změny posuď v náhledu rozdílů. Až Přijmout uloží návrh. Po úpravě připoj aktuální verzi. Výtah používá první věty. Starší zprávy zůstanou v historii.
- **Dokument** otevřeš na úvodní ploše. Začni textem nebo importem v Dokumentech. Zdroj je Markdown. Označ odstavec a zvol Do kontextu, pak požádej třeba „Zkrať tento odstavec na dvě věty“. Bez výběru se připojí celý text. PDF otevře systémový tisk, zvol Uložit jako PDF. Word podporuje běžný text, základní nadpisy, odrážky a jednoduché tabulky. Složitá sazba, obrázky, odkazy a styly se mohou ztratit. TXT zachovává značky Markdown. PDF importuje jen text bez OCR.
- **Tabulka** podporuje až 500 řádků a 26 sloupců na list. Zadej do A1 slovo Měsíc a do B1 Výdaj. Vyplň další řádky a vyzkoušej =SUM(B2:B4). Další vzorce zahrnují AVERAGE, COUNT, MIN, MAX a IF. Odděluj argumenty čárkou nebo středníkem, desetinná čísla piš s tečkou. Odkazy fungují v rámci listu. IF počítá obě větve. Řazení zahrnuje záhlaví. CSV je pro jeden list, při exportu chrání proti vloženým vzorcům. XLSX převádí hodnoty a část vzorců, bez záruky zachování formátů. Používej důvěryhodné soubory.
- **Graf** vytvoř výběrem A1 až B4 tažením nebo Shift+kliknutím a volbou Vytvořit graf. První sloupec určuje popisky, první řádek názvy. Pro bodový graf použij čísla. Změny zdrojového listu uvidíš při otevření grafu. Tužka mění název. PNG stáhne obrázek.
- **Aplikace** pracují se soubory a ZIP. Složka vznikne s README.md. V náhledu se spouští jednoduché HTML s místními CSS a JS. Použij index.html, style.css a script.js. TypeScript a JSX můžeš editovat. Pro známý vstup main nebo index ve formátu TS/TSX/JSX se kompiluje v prohlížeči s lokálními soubory a vestavěným Reactem. Backendové soubory můžeš editovat a stáhnout v ZIP. U cizího kódu nejdřív zkontroluj soubory. Pomocí Rozdělit uvidíš změny ihned.
- **GitHub** načte repozitáře, případně napiš vlastník/název. Načti větve, vyber větev a kliknutím označ jednotlivé cesty. Importuj výběr jako aplikaci. Do kontextu AI připojuj pouze prověřený kód. Po úpravě se vrať do GitHubu, znovu načti cílovou větev, vyber místní aplikaci a stiskni Porovnat. Zkontroluj každý soubor. Schválení vytvoří commit na nové větvi vibedesk/… a volitelný pull request. Neodesílá smazání. U přejmenování zůstane stará cesta na serveru. Po chybě před opakováním zkontroluj vzdálené větve.
- **Historie** otevře chat nebo soubor. Ikona hodin v editoru ukáže předchozí verze. Ruční úpravy se seskupují do několika sekund, ukládá se nejvýše 40 snímků na objekt. Zpět vrátí poslední snímek.
- **Zálohy** stáhneš v Nastavení. JSON obsahuje místní data včetně historie. Ulož ho bezpečně. Obnovení po kontrole verze nahradí všechna data. Samostatný export projektu se importuje v Projektech jako kopie. Lokální úložiště se nesynchronizuje. Nepracuj ve více kartách najednou.

## Vercel

Použij pouze plán, jehož aktuální podmínky dovolují tvé osobní nekomerční použití. Projekt vyžaduje Next.js server, statický export nestačí. Importuj privátní Git repozitář do [Vercelu](https://vercel.com/docs/frameworks/full-stack/nextjs), zvol Next.js, Node 24 a npm ci. Před zpřístupněním nastav silné DESK_PASSWORD a DESK_ORIGIN na přesný HTTPS původ bez koncového lomítka. Přidej klíče jen pro chráněné produkční prostředí. Zapni omezení přístupu a distribuované omezení požadavků. Bez této ochrany ponech službu lokální. Zkontroluj odmítnutí nepřihlášených a cizích požadavků podle TESTING.md. Vercel nebyl použit ani ověřen.

## Další vývoj

Schémata a návrhy změn jsou v core.ts, parser vzorců ve formula.ts a převody ve formats.ts. Rozhraní je v app/page.tsx, editory v app/editors.tsx a integrační panel v app/git.tsx. Nového poskytovatele přidávej přes serverové rozhraní v app/api/route.ts se samostatnou kontrolou cen, nikdy z klienta. Před změnou datového modelu přidej migraci pro IndexedDB i JSON. Viz AGENTS.md, TESTING.md, SECURITY.md, DEVELOPMENT_STATUS.md a ROADMAP.md.

V síti s povinnou důvěryhodnou proxy může Node 24 vyžadovat proměnné NODE_USE_ENV_PROXY=1 a NODE_USE_SYSTEM_CA=1. Nevypínej ověřování certifikátů.

## Práce s dlouhou odpovědí

1. V nabídce modelů můžeš vybrat bezplatný model podle úkolu. Předvolby porovnají zveřejněné parametry a odhad kontextu. Dostupnost poskytovatele se může změnit.
2. U rozsáhlého webu požádej o index.html, styles.css a script.js. Počkej na kontrolu návrhu a porovnej změny. Teprve volba Přijmout aktualizuje projekt. Náhled spouští kód v izolovaném rámci. Jeho dočasná paměť zaniká při restartu. Pro uložení dat použij export souboru a potvrď stažení ve VibeDesku.
3. Po přerušení otevři původní chat. Volba Pokračovat v generování zahájí nový požadavek s konceptem. U vícesouborového návrhu zachová dokončené bloky a žádá celý přerušený soubor znovu. Volba Zkusit znovu odešle zadání bez rozpracované odpovědi. Můžeš předem změnit model. Každý požadavek využívá limit poskytovatele.
4. Pro přesnou náhradu vyber úryvek, klikni na Do kontextu a zapni příslušnou volbu. Model s podporou structured_outputs dostane schéma JSON. Výsledek stále vyžaduje kontrolu. Samostatný HTML text lze zkopírovat ze zdroje, sám žádnou změnu neprovede.
5. Před zavřením počkej na Uloženo lokálně. Při hlášení konfliktu stáhni zálohu v Nastavení, obnov kartu a porovnej verze. Obnovení zálohy nahradí celé místní prostředí.

## Uložení z chatu na GitHub

Otevři aplikaci nebo dokument a napiš „Ulož to na GitHub do vlastník/repozitář“. Funguje i „Vytvoř kalkulačku a ulož ji na GitHub“. V druhém případě nejdřív přijmi návrh. Pod přijatou změnou je také tlačítko Uložit na GitHub.

1. Použij existující repozitář s alespoň jedním commitem. Při založení na GitHubu stačí zapnout README. Pro soukromá data zvol Private.
2. V přihlášeném VibeDesku otevři GitHub. Pokud server nemá vlastní token, lze připojit fine-grained token jen pro tuto relaci. Vyber pouze daný repozitář, nastav krátkou platnost a oprávnění Contents na Read and write. Token patří do chráněného pole v panelu GitHub, nikdy do chatu.
3. Zkontroluj vybranou položku, repozitář, viditelnost a rozdíly proti výchozí větvi. Schval změny a potvrď odeslání. V chatu pak najdeš odkaz na novou větev vibedesk/… . Každé odeslání vytvoří vlastní větev z aktuální výchozí větve. Původní větev zůstává beze změny. Pro volitelný pull request slouží ruční panel GitHub.
4. Příkaz ukládá právě jednu položku. Aplikace se uloží jako soubory, dokument jako Markdown, tabulka jako JSON listů a graf jako JSON nastavení bez zdrojové tabulky. Cíl se pamatuje v projektu. Při nejasném výběru ho oprav před schválením. Automatická synchronizace na pozadí není zapnutá.

Přímé uložení funguje bez OpenRouteru. Porovnání je omezené na 100 souborů po 200 000 znacích a velikost požadavku API. Nepodporuje smazání ani změny oprávnění souboru. Po ztrátě spojení před opakováním zkontroluj vzdálené větve.

## Stav vydání 1.3

[Výsledky](CHRISTMAS_RELEASE_REPORT.md) · [Kontroly](RELEASE_CHECKLIST.md) · [Testy poskytovatelů a modelů](MODEL_BENCHMARK.md) · [Další relace](NEXT_SESSION.md)
