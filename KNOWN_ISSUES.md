# Známá omezení 4.1

Windows instalátor a přenosný soubor nejsou podepsané. Přenosná verze se při spuštění rozbaluje. Modely nejsou součástí programu. Ověřeno živé místní generování na CPU, kvalita hotového webu a CRM je nízká. Codex vyžaduje kompatibilní nativní CLI a vlastní přihlášení. Web bez desktopového mostu používá ruční předání. U Groq, Anthropic a Cloudflare se v bezplatném režimu nedá z katalogu ověřit účtování. [Podrobnosti](VIBEDESK_4.1_PROVIDERS.md)

---

# Otevřené problémy

## Stav ve větvi 2.2

- Přínos pro kvalitu výstupu skutečných modelů zatím není změřen. Testy používají simulované odpovědi.
- Kontrola zadání hledá jen prokazatelné chyby (chybějící hodnota, neúčinný styl, skryté potvrzení, chybějící překladové atributy). Prázdný výsledek neprokazuje splnění a nález neblokuje přijetí.
- Tlačítko „Nechat AI opravit“ je u běžných úprav. Kroky agenta používají dosavadní opravu podle funkčních testů.
- Uložený web Studio Pramen se sám neopravil. Kontrola jeho chyby nyní hlásí.

## Aktuální stav v 2.0.0-rc.1

- Denní bezplatná kvóta OpenRouteru zablokovala živý Nemotron. Tvorba ordinace a firemní aplikace, hodnocení Vision a párové porovnání modelové kvality proto čekají na ověření.
- Kontrola DOM podporuje kontrast pro měřitelné jednobarevné texty. Zhodnocení typografie, fotografií a dalších složitějších vizuálních vlastností využívá uživatelem přiložené screenshoty a povoleného Vision poskytovatele. Automatické pořizování snímků a následný redesign nejsou součástí tohoto kandidáta.
- Lokální spuštění prošlo na Linuxu. Živá instalace na Windows, inference LM Studio a externí GitHub zápis z aplikace zůstávají neověřené.
- Dřívější chybu kliknutí po undo se po opravě nepodařilo vyvolat v 25 cílených opakováních. Podrobnosti jsou v reportu.

[Report 2.0](VIBEDESK_2.0_REPORT.md)

## Aktuální stav v 1.7.0-rc.1

- Při jednom průchodu opakovaných testů se bezprostřední kliknutí po undo neplatného JavaScriptu v živém náhledu neprojevilo. Dokument i stav projektu zůstaly dostupné. Stejný scénář následně prošel 25 samostatnými pokusy se záznamem při selhání. Přesná příčina zůstává otevřená.
- Živý benchmark nového firemního projektu zablokovala vyčerpaná denní kvóta bezplatných modelů OpenRouteru. Katalog a serverová blokace placených modelů byly ověřeny živě. Vývoj existujícího velkého projektu byl ověřen se simulovaným poskytovatelem.
- Náhled s kompilovaným JavaScriptem používá jeden vstupní soubor. Projekt s více samostatnými značkami script type=module potřebuje vlastní společný vstup, který ostatní moduly importuje.
- Windows a živé schválené zápisy z aplikace do GitHubu vyžadují samostatné cílové prostředí. [Výsledky vydání](VIBEDESK_1.7_REPORT.md)

## Aktuální stav v 1.4.0-rc.1

- V katalogu může být bezplatný model, který je v okamžiku požadavku nedostupný. Router využívá pozorovanou historii, čekání serveru a kompatibilitu. Výsledky několika živých požadavků nepředstavují záruku budoucí dostupnosti nebo kvality kódu.
- Funkční kontrola náhledu porovnává text nebo hodnotu jednoho prvku po volitelném kliknutí. Neslouží jako úplná regresní sada nebo bezpečnostní audit generované aplikace. Při syntaktické či sestavovací chybě může zobrazit předchozí náhled. Běhové výjimky vyžadují kontrolu konzole a případnou obnovu zdroje.
- Hodnoty izolovaného náhledu mají po zapnutí limit 64 položek a 64 000 serializovaných bajtů. Zůstávají v profilu prohlížeče. Záloha pracovního prostoru přenáší zdrojový kód. Data generované aplikace lze přenést jejím vlastním exportem, pokud ho nabízí.
- Místní historie pracovního prostoru se stále ukládá ve snímcích IndexedDB. Rozdělení do menších záznamů vyžaduje migraci a test obnovy. Pro běh agenta je potřeba otevřená karta.
- Živý zápis z aplikace do GitHubu, praktický start na Windows 10 a 11 a lokální model Ollama čekají na ověření v cílovém prostředí.

## Aktuální stav v 1.3.2-rc.1

- Dočasný limit 429 se ukládá pro daného poskytovatele v místním profilu. Jiný profil a zařízení mají vlastní stav. Zbývající kvóta se uvádí, když ji poskytovatel pošle. Výpadek nebo vyčerpání kvóty vyžaduje rozhodnutí uživatele o dalším pokusu nebo modelu.
- GitHub čtení ověřeno živě. Zápisy z aplikace pokrývají simulované testy. Konzervativní filtr tajemství může odmítnout i zdroj obsahující pouze ukázku či vzor tokenu. Panel standardně porovnává textové soubory a samostatná větev nevynucuje synchronizaci lokálních dat.
- Projektová historie pořád používá snímky IndexedDB. Při násilném ukončení může chybět část streamu od posledního zápisu. Velká uživatelská úložiště, souběžné slučování konceptů a běh agenta při zavřené kartě zůstávají otevřené.
- Společný Node launcher ověřen na Linuxu. Test CMD na skutečných Windows, živá Ollama a chování hostingu po delším uspání jsou další body k ověření.

## Aktuální stav v 1.3.1

- Zdroj je na soukromém GitHubu a načítání přes aplikaci bylo ověřeno. Vytvoření commitu nebo PR z aplikace nadále kryjí simulované testy. Git push vydání proběhl samostatně přes Git CLI.
- Agent potřebuje otevřenou kartu. Počítej s limitem modelu i s limitem serveru. Dokončené bloky z nedokončené odpovědi lze obnovit, pokud se stihly uložit a cílová revize je stále platná.
- Konfliktní koncept z druhé karty lze stáhnout a uložit ručně. Úložiště stále zapisuje snímek pracovního prostoru. Velké historie mají vyšší paměťové a časové nároky.
- Produkční Linux server, aplikace a živý OpenRouter byly prověřeny lokálně. Chování po uspání cloudového portálu, Windows a ostatní živí poskytovatelé vyžadují další ověření.

## Historický stav do 1.3.0

- **13 • P2** Násilné ukončení prohlížeče před zápisem může ztratit poslední část streamu. Před odchodem počkej na potvrzení uložení. Pokračování vyžaduje dostupný kontext a nový požadavek. Nad limitem API 800 000 bajtů může být nutné rozdělit zdroj ručně.
- **14 • P2** GitHub načítá první stovku repozitářů a větví a 15 commitů. Filtr cest zobrazuje prvních 200 shod. Zkrácený vzdálený strom je odmítnut.
- **15 • P2** U velkých projektů stále roste cena klonování a ukládání celé historie do IndexedDB. Konflikty mezi kartami se neslučují automaticky.

## Omezení ověření

Externí přihlášený portál, živý GitHub a jeho zápisy, schéma JSON u všech kombinací poskytovatelů, plná obousměrná věrnost Office, všechny typy grafů, extrémní objemy a skutečné přeplnění disku nebyly ověřeny. Simulovaná kvóta ověřuje chybovou větev. Nestačí k potvrzení všech podmínek havárie. Importované a generované aplikace mohou mít vlastní logické chyby. Testovací finance slouží jen k regresním testům s fiktivními daty, nemají ověřené mazání při aktivním filtru ani sanitaci nedůvěryhodných vstupů. Kontrola návrhu ověřuje strukturu a cíl, funkčnost vždy prověř v náhledu.

## 1.2 Pro

- **16 • P1** Fronta je lokální. Přerušení před uložením může ztratit poslední změny. Cyklus více ručně zvolených závislostí blokuje start, dokud vazbu neuvolníš. Agent neprovádí vzdálené operace samostatně. Zrušení během přenosu vyžaduje nejprve zastavení. Textová odpověď kroku neprokazuje splnění zadání.
- **17 • P2** Router je heuristika pro jednu službu. Otázku ceny řeší konzervativně. Dostupná metadata i počty se mění. Zbývající kvóta se uvádí jen u rozpoznané hlavičky, statistika slučuje chyby a přerušení. Limit požadavků platí místně. Výběr Vision a čtení přílohy byly testovány s náhradou vzdáleného API.
- **18 • P2** Výběr prvku je orientační, může minout dynamický zdroj. Diagnostika nekontroluje celý překlad TS ani úplnost chování aplikace. U běhové chyby nabízí první soubor JS jako výchozí. Vlastní backend a projekty s bundlerem vyžadují jiné prostředí pro běh. Krátká ochrana vstupu při načítání rámce snižuje riziko ztráty prvního kliknutí. Ověřeno pouze v Chromiu.
- **19 • P2** Rich text se převádí do Markdownu. Složitý obsah nemusí zachovat rozvržení, externí obrázky se nenačítají. Poznámky jsou součástí textu. PPTX podporuje základní tabulky, text a motivy. Embedding obrázků, živých grafů ani samostatný export prezentace do PDF není hotový. Složitá tabulka může přesáhnout plochu snímku. Není kombinovaný graf.
- **20 • P2** Průzkum pokrývá českou Wikipedii. Lokální znalosti používají překrývající se úryvky a shodu slov. Předané zdroje dokládají vstup, ne původ každého výroku AI. Zvolený asistent má oprávnění podle pracovního režimu, bez samostatného seznamu práv pro každý nástroj.
- **21 • P2** Přímé služby mimo OpenRouter, živý GitHub a Vercel vyžadují další ověření. Vercel podporuje jen jednoduché statické podklady pro existující projekt. Nevystavuj citlivá data. Import GitHubu, logy a texty z webu mohou obsahovat nedůvěryhodné pokyny.

## 1.3 Christmas Release

- **P0.** GitHub App nemá ověřený přístup k cílovému soukromému repozitáři. Při ztrátě workspace použij soukromý ZIP a Git bundle. Trvalé nasazení s účtem otce se neuskutečnilo. Windows launcher má ověřený odpovídající Node server na Linuxu.
- **P1.** Agent běží ve zvolené kartě. Automaticky ukládá jen deterministicky validované změny v povolených typech. Při kvótě čeká. Nastavení tokenů je místní odhad. Pokračování u existujícího kódu závisí na stále platné revizi a případné obnově ručního výběru.
- **P1.** Markdown má cílení podle revize a pozice výběru. Stabilní ID bloků napříč přesuny a hromadné rozhodování o více nezávislých návrzích zůstávají otevřené. Těžké importy a velmi objemné databáze mohou být pomalé.
- **P2.** Náhled Reactu a TSX používá lokální importy a omezenou podmnožinu Reactu. Nemá plnou kontrolu typů, běh testů projektu ani npm instalaci. Visual Edit určuje kandidátní zdroje podle textové shody a výsledného prvku.
- **P2.** PPTX importuje základní texty a pravidelné tabulky, obrázky, grafy a rozložení se mohou ztratit. PDF čte text bez OCR. Tisk PDF závisí na prohlížeči.
- **P3.** Brave Search vyžaduje klíč a vědomé povolení možného účtování. Získané výsledky se neprocházejí na serveru. Manifest je dostupný. Offline cache hostované instalace a skutečná instalace na Windows vyžadují další ověření.


## 1.5 · Hranice ověření

- Fronta pracuje v otevřené kartě. Projektový plán a dokončené dávky přežijí reload. Po zavření není spuštěný vývojový worker.
- Rozklad pracuje s novou statickou HTML/CSS/JS aplikací. Úpravy existujících aplikací, dokumentů a dalších položek zůstávají ve stávajících pracovních režimech. Náhled ani testy nespouštějí backend nebo cizí balíčky.
- AI může navrhnout neproveditelný plán, chybné selektory nebo neúplný kód. Před schválením může uživatel zopakovat funkční kontroly. Funkční chyby vedou k návrhu opravy a opakování sady.
- Při nedostupnosti bezplatné AI zůstane úkol v projektu. Zotavení zahrnuje ruční volbu jiného poskytovatele jen s příslušným souhlasem.

## 1.6 · Hranice analýzy

- Hledání názvů je syntaktické. Bez plného překladače nelze rozlišit všechny stejnojmenné proměnné a dynamické závislosti. Kontrola exportů je přesná u přímo dohledatelných importů. Žolíkové reexporty a některé destrukturované deklarace přenechává prohlížečovému sestavení.
- Vícekroková editace vyžaduje připojení existující aplikace a zaměřuje se na cílené náhrady v jejích souborech. Dynamické instalace balíčků, serverový běh a refaktor bez schválení nemají v tomto režimu podporu.
- U velkých nebo nejednoznačných úryvků požádej o menší rozsah. Při změně revize potřebuje agent nový plán. Předchozí návrh zůstane ve frontě k nahlédnutí.
- Statická kontrola odhalí některé chybějící exporty. Kompatibilitu názvů HTML prvků, chování formulářů a správnost výpočtů ověřují skutečné scénáře v náhledu.
