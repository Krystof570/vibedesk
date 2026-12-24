# Novinky ve verzi 4.1

Pro ChatGPT Plus, ruční předání a přímé místní generování použij [návod pro první projekt](VIBEDESK_4.1_START.md). Přehled ověřených možností a omezení najdeš v [porovnání služeb](VIBEDESK_4.1_PROVIDERS.md).

---

# VibeDesk pro tátu

**Vítej ve VibeDesku. Tvoje vlastní AI pracovní prostředí. Vytvořeno pro tebe. Veselé Vánoce!**

Ve vánočním přání klikni na **Spustit VibeDesk**. Hostovaná verze se otevře v prohlížeči. Přihlas se heslem od správce a v chatu si vyber model označený **FREE ONLY**. Při vyčerpání kvóty můžeš dál pracovat s uloženými dokumenty a k úkolu se vrátit později.

Pokud používáš místní instalaci, dvakrát klikni na **Spustit-VibeDesk.cmd** a po spuštění otevři http://127.0.0.1:3000/. První instalaci a nastavení AI popisuje [návod k provozu](DEPLOYMENT_GUIDE.md).

## Vyzkoušej si pracovní prostor

- Na úvodní stránce klikni na **Vyzkoušet ukázku**. Business Workspace obsahuje fiktivní podnikatelský plán, rozpočet, graf, prezentaci i jednoduchou aplikaci Výdaje. Původní prostor otevři přes nabídku projektů nahoře.
- Pro základní práci stačí **Dokument**, **Tabulka**, **Graf**, **Aplikace** nebo chat. Nabídka **Nástroje Pro** obsahuje asistenty, GitHub, body obnovy a pokročilé nastavení.
- Založ vlastní projekt přes **Projekty → Nový projekt**. Pomocí Ctrl+K můžeš vyhledávat soubory, chaty a příkazy.
- V **Nástroje Pro → Poskytovatelé AI** otestuj klíč a vyber službu. **FREE ONLY** filtruje modely s ověřenou nulovou cenou. V okně modelů si můžeš vybrat model nebo účel. Při výpadku otevři v chatu **Najít alternativu zdarma**. Přenos k dalším připojeným službám si zapni ve výběru modelů a potvrď volbu.
- V **Kontextu** vidíš připojené úryvky a historii, která se odešle. Podklady můžeš odebrat. Rozpočet historie zkracuje odesílané zprávy. Původní chat zůstává uložený.

Při úpravě většího webu otevři správný projekt a v zadání uveď názvy stránek nebo souborů. VibeDesk nabídne relevantní úryvky s cestami. U rozsáhlého zadání použij **Agent Studio**, kde můžeš zkontrolovat plán a vrátit se k pozastavenému úkolu. FREE ONLY platí pro celou aplikaci. Při limitu počkej nebo použij nabídku **Najít alternativu zdarma**. Před pokračováním zkontroluj poskytovatele, kterému odešleš podklady.

## Dokument a aplikace

Otevři dokument a myší nebo klávesnicí označ text uvnitř editoru. Vyber **Zkrátit**, **Opravit** nebo jinou akci, zkontroluj zadání v chatu a odešli ho. V návrhu uvidíš rozdíl. **Přijmout** uloží změnu do vybrané části, **Odmítnout** ji zahodí. Bod obnovy vznikne před přijetím. Vizuální úpravy dokumentu ukládají koncept, který pro export převeď do Markdownu.

Pro aplikaci zkus v režimu EDIT zadat „Vytvoř evidenci výdajů z index.html, style.css a script.js.“ Přijmi zkontrolovaný návrh a otevři **Náhled**. Pro změnu části vzhledu použij **Vybrat prvek**, najeď na něj a klikni. Doplň pokyn v chatu a prohlédni diff před přijetím. Běhové a syntaktické potíže jsou v **Problémy**. U opravy zkontroluj, že funguje původní scénář. Ukázkové soubory TypeScriptu a Reactu můžeš sestavit uvnitř prohlížeče s lokálními importy a vestavěným Reactem. Balíčky a backend otevři v samostatném vývojovém prostředí.

Při otevření běžného návrhu změny webu VibeDesk zkusí spustit úvodní stránku v izolovaném náhledu. Výsledek najdeš pod diffem v **Testy aplikace**. Pokud úprava mění formulář, navigaci nebo výpočet, zkus tuto akci v náhledu nebo jí přidej vlastní funkční test.

## Fotky a logo na webu

V editoru aplikace použij **Přidat obrázky**. Podporované formáty jsou PNG, JPEG, WebP a GIF do 2 MB na soubor, celkem přibližně 4,5 MB na projekt. Obrázek `logo.png` najdeš po importu v `media/logo.png`. V HTML použij `<img src="/media/logo.png" alt="Logo">`, v CSS můžeš použít `url("/media/logo.png")`. V Reactu použij relativní import obrázku. Také můžeš nahrát ZIP s existujícími obrázky a složkami.

Webový ZIP i záloha uchovávají původní obrazové soubory. Pro zveřejnění projektu s obrázky použij úplný ZIP. Panely GitHub a nasazení statického webu pracují s textovými soubory.

## Agent a obnovení

Pro složitější úpravu zvol **Do hloubky** a potvrď běh pro aktuální projekt a poskytovatele. Pokud v plánu chybí informace, agent si může jednou dohledat až čtyři soubory. Po sestavení návrhu spustí funkční kontrolu v izolovaném prohlížeči. Při zjištěné chybě může podle rozpočtu vyzkoušet omezenou opravu a spustit stejnou sadu znovu. Před uložením zkontroluj diff a výsledky.

V návrhu s funkčními testy můžeš spustit stejné kontroly i nad původní verzí. Po obnovení karty otevři uložený návrh nebo pokračuj v úkolu přes Agent Studio. Kvůli obnovení se samostatně neodešle další AI požadavek.

Otevři **Agent Studio → Pravidla běhu**. Pokud chceš automaticky pokračovat, zapni přepínač a případně povol ověřené místní úpravy. Vyber **AGENT**, zadej úkol a potvrď rozsah odeslaných dat. Před uložením agent kontroluje návrh a revizi. Vyčerpání kvóty nebo neúspěšná kontrola práci pozastaví. Po návratu otevři úkol ve frontě a zvol **Pokračovat v úkolu**. Změny na GitHubu dál vyžadují kontrolu a samostatné schválení.

## Soubory a zálohy

Když na místní adrese selže připojení k serveru, můžeš dál používat místní editory. Po návratu spojení použij **Obnovit připojení**. Když se zasekne odpověď AI, VibeDesk zachová přijatou část. Volba **Pokračovat v generování** ji zkusí doplnit.

Položku odstraněnou ze seznamu obnovíš přes **Nástroje Pro → Body obnovy**. Rozbal bod **Před odstraněním** a zvol **Obnovit položku**. Celou zálohu načteš přes **Nastavení → Obnovit zálohu**. Před obnovou si můžeš stáhnout zálohu rozepsané práce.

- DOCX, Markdown, TXT, CSV, XLSX, PPTX a ZIP přidáš přes sponku. PDF se načítá jako text. Prezentaci otevřeš přes **Snímky** a vyexportuješ do PPTX. U složité sazby a médií zkontroluj výsledek v cílovém editoru.
- Pro soukromé uložení položky otevři GitHub, připoj omezený token a v EDIT napiš „Ulož to na GitHub do vlastník/repozitář.“ Ověř cíl, soubory a rozdíly. Schválený zápis vytvoří novou větev.
- Pro přenos na jiný počítač otevři **Nastavení → Stáhnout zálohu**. JSON schovej soukromě. V novém profilu ji načti přes **Obnovit zálohu**. Jednotlivý projekt přenes přes **Projekty**.

## První spuštění ve verzi 3.3

1. Otevři odkaz na VibeDesk, který ti poslal správce, a přihlas se heslem.
2. V průvodci otevři kartu **OpenRouter**, klikni na odkaz a v účtu vytvoř vlastní API klíč. Vlož jej do pole **API klíč OpenRouter** a zvol **Ověřit a uložit OpenRouter**. Jeden poskytovatel stačí.
3. Nech zapnutý doporučený **Automatický výběr**. Při výpadku může VibeDesk zkusit kompatibilní bezplatný model jiné zapnuté služby. Před odesláním vybraných dat ukáže seznam možných služeb.
4. Klikni na **Začít pracovat**. V **Nastavení → Průvodce připojením AI** můžeš klíč vyměnit nebo odstranit. V **Nástroje Pro → Poskytovatelé AI** můžeš službu vypnout pro projekt a prohlédnout si poslední úspěch, chybu a stav kvóty.

Místní projekty a editory fungují i bez AI. Klíče platí v přihlášené relaci nejvýše osm hodin, pro další relaci je vlož znovu. Měsíční předplatné VibeDesk nevyžaduje. Poskytovatelé uplatňují vlastní limity. Když zbývající kvótu neposkytnou, VibeDesk zobrazuje stav **neznámá**.

Gemini lze použít po ověření, že přesný klíč patří projektu s vypnutou fakturací. Pokud se v kartě zobrazí chybějící ověření, požádej správce o přidání projektu k ověřování. Groq v této verzi ověřuje klíč a seznam modelů. Generování vyžaduje prokazatelně bezplatný tarif a katalog Groq tuto informaci nepotvrzuje.

Při výpadku v automatickém režimu VibeDesk zachová zadání a ověřené projektové kroky a případnou nedokončenou odpověď začne znovu. Pokud nespolupracuje žádná zapnutá služba, počkej do uvedeného času nebo uprav připojení. Rozpracovaný návrh zůstane v chatu a dostupný návrh změny pořád prochází kontrolou a schválením.

## Web a Desktop 4.1

Pro Windows x64 je k dispozici [předběžné vydání 4.1 RC1](https://github.com/Krystof570/vibedesk/releases/tag/v4.1.0-rc.1). Před aktualizací si v nastavení ulož zálohu. Zkontroluj původ souboru a jeho SHA-256 podle [návodu pro Desktop](DESKTOP_BUILD_GUIDE.md). Programy jsou bez digitálního podpisu. Pro první vyzkoušení zvol **Začít bez připojení**. Dokumenty a náhledy budou fungovat i bez účtu AI.

U cizí složky zvol **Pouze otevřít kopii**. Kontrolu Gitem povol jen u důvěryhodného projektu. Pokud aplikace oznámí vynechané soubory, před další prací ověř, že máš všechny potřebné podklady. Při chybě ukládání nech okno otevřené, stáhni zálohu a zvol **Zkusit uložit znovu**.

Web funguje přímo v prohlížeči. V **Nastavení → Stáhnout VibeDesk Desktop** najdeš podporovaný systém, kontrolní součet a postup instalace. V Desktopu můžeš přes **Projekty → Otevřít místní složku** načíst pracovní kopii skutečných souborů a po úpravách ji vyexportovat do ZIP.

Připojení najdeš v **Nástroje Pro → Správa AI**. Na HTTPS webu můžeš použít **Připojit účet OpenRouter** nebo vložit vlastní klíč. Desktop ukládá ověřené klíče pomocí zabezpečení systému, pokud je dostupné. Klíče můžeš odebrat ve stejném nastavení. Webové připojení trvá do vypršení přihlášené relace.

V **Správě AI → Lokální AI** Desktop vyhledá modely na spuštěném místním serveru. Po potvrzení lokálního modelu se zapne směrování **Local**. Pro použití externího agenta můžeš zkopírovat rozepsané zadání do jeho oficiálního klienta.

Pro přenos vyber **Nastavení → Stáhnout zálohu**. Na druhé platformě ji po kontrole obnov. Záloha obsahuje práci a nastavení projektů. Klíče a hesla zadej samostatně.

Pokud správce zapnul Google, na webu zvol **Přihlásit přes Google** a vyber schválený účet. Jako zálohu můžeš použít přihlášení heslem. Google účet začíná s vlastním místním prostorem. Existující práci přeneseš obnovením zálohy.
