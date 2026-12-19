# VibeDesk 1.4.0-rc.1 Professional

Kandidát navazuje na `f51bf9b` z větve `release/v1.3.2-rc`. Pracovní větev je `release/v1.4-professional` v soukromém repozitáři `Krystof570/vibedesk`. Změny nebyly sloučeny do `main`, `release/v1.3.2-rc` ani `claude/ui-ux`. Před aktualizací běžel cloudový náhled z pracovního adresáře větve `release/stability`. Dřívější sestavení nemělo označení commitu, takže přesný zdroj původního nezávislého testu z něj nelze doložit.

## Změny proti 1.3.2

| Oblast | Nové chování |
| --- | --- |
| Přesné editace | Rozpoznaná dvojice přesně uvozených textů připraví místní návrh bez požadavku AI. Ověřuje se jediný cíl, původní řetězec, revize a jednoznačnost v označeném úryvku. Výsledek vyžaduje ruční přijetí. |
| Strukturované návrhy | Přijme se celý JSON včetně samostatného Markdown bloku. Model může navrhnout jednoznačnou část výběru. Chybné id, revizi, cestu nebo pozici nelze uhodnout. Výstup s chybou zůstane dostupný a může vytvořit stručný opravný pokyn. Rozpočet projektu a limit dvou opravných pokusů u stejného modelu se kontrolují před odesláním. |
| Více souborů | Jedna revize aplikace může mít až 20 cílených, nepřekrývajících se náhrad v připojených souborech. Jediná chyba odmítne celý návrh. Diff ukazuje změněné soubory zvlášť a přijetí se dá vrátit jedním krokem. |
| Model router | Kandidáti se řadí podle úkolu, doložené ceny, kontextu, schopnosti strukturovaného výstupu, času a výsledků. Při výpadku se zohledňuje dostupnost služby i modelu, doba `Retry-After`, schválený rozsah poskytovatelů a původní kontext. Po 429 bez hlavičky se dočasně pozastaví konkrétní model. Fallback vyžaduje výběr uživatele a žádný placený model nenabízí. |
| Náhled a diagnostika | Náhled může ponechat poslední funkční verzi při chybě syntaxe nebo sestavení. Diagnostika kontroluje také inline JavaScript a u vloženého místního skriptu použije označení zdroje, pokud je prohlížeč poskytne. Volitelná kontrola vyhodnotí text nebo hodnotu prvku po kliknutí. Po opravě lze použít stejnou kontrolu. |
| Data náhledu | Přepínač **Ukládat data náhledu** zapne oddělené lokální hodnoty dané aplikace. Hodnoty přežijí restart rámce a reload stránky. Tlačítko **Vymazat data náhledu** vyžaduje potvrzení a odstraní jen hodnoty vybraného náhledu. |
| Pracovní prostředí | Dialogy aplikace nahrazují `alert`, `confirm` a `prompt` v uživatelském rozhraní hostitele. Zůstal explicitní souhlas pro sdílení dat, placené požadavky, destruktivní změny a GitHub zápisy. Panely mají klávesnicí ovládané hranice a editor otevřené záložky souborů. Dokumenty a verze používají přímý textový diff. |
| GitHub | Import a původní ochrana revize a viditelnosti zůstaly k dispozici. V panelu se před zápisem zobrazí rozdíl, návrh názvu commitu, cílová větev a samostatné potvrzení publikace nebo PR. |

## Ověření a scénáře

Čistá instalace s Node 24, lint, typecheck a produkční build prošly. Vitest prošel **47/47** a Playwright Chromium **43/43**. `npm audit --omit=dev` nehlásil žádnou známou zranitelnost v produkčních závislostech.

| Scénář | Ověření |
| --- | --- |
| A · Vícesouborová aplikace | Živý Nano Omni za 16,3 s vytvořil HTML, CSS a JavaScript. Po schválení a reloadu dvě kliknutí dala 10 a 20 Kč a přesně jeden a dva sloupce o výšce 10. Kontrola proběhla na nové fiktivní aplikaci. |
| B a C · Přesné úpravy | Chromium provedlo deset po sobě jdoucích schválených přesných náhrad. V každém kroku byl skutečný diff. Původní znění, ostatní řádky, reload a funkce Zpět byly zahrnuté v kontrole. Všech deset místních úprav využilo nula požadavků AI. |
| D a J · Přerušení a dlouhý běh | Produkční sestavy dokončily dva běhy za 601,3 a 601,4 s. Při pěti opakovaných akcích během streamu se vždy zobrazilo jediné oznámení bez vyskakovacího dialogu. Po reloadu uprostřed přenosu prošlo pokračování i kliknutí ve výsledném náhledu. Počet požadavků byl přesně dva včetně ručně zahájeného pokračování. Následné úpravy fokusu a kontrastu prošly samostatným úplným průchodem Playwright. |
| E · Výpadek a kvóta | Playwright se simulovaným poskytovatelem zkouší 503, 429, další bezplatnou možnost, udržení čekání po reloadu a obnovu kontextu. Živý účet Free Only odmítl placený model ještě před generováním. |
| F · Kontrola a oprava aplikace | Business Workspace ověřuje vyvolání skutečné JS výjimky, Auto Debug se simulovanou odpovědí, ruční schválení a původní i opravené chování. Další test ověřuje syntaktickou chybu v inline skriptu, označení souboru, ponechání předchozího náhledu a obnovu pomocí Zpět. |
| G · Dlouhý dokument | Playwright upravil jen cílový odstavec rozsáhlého českého dokumentu, provedl undo, vložil tabulku, vyexportoval DOCX a obnovil data v druhém profilu. Odpověď AI je simulovaná. |
| H · GitHub workflow | Živě ověřeno čtení soukromého repozitáře, cíle, větví, historie, stromu a souborů. Simulované rozhraní pokrývá import dvou souborů, návrh AI, přesný diff, zrušení a následně jeden schválený PR na nové větvi. Živý zápis z aplikace nebyl součástí tohoto testu. |
| I · Větší projekt | Test ověřuje uložení a reload 62 souborů, jejich obsah v ZIP a interakci v náhledu. Test zálohy nezávisle ověřuje přenos dlouhého dokumentu a projektu do nového profilu. |
| K · Izolace | Testy ověřují `sandbox="allow-scripts"`, přetrvání jen zapnutých hodnot v náhledu, nemožnost číst uložené hodnoty hlavního profilu a samostatné vymazání uložených dat. |

Vedle těchto případů produkční Playwright ověřil výpočty a grafy v tabulkách, obsah exportů Office, PDF, PPTX, vizuální výběr a tmavý i světlý režim v mobilních, tabletových a desktopových rozměrech. Samostatná kontrola v Chromiu ověřila oddělení dvou náhledových úložišť, vrácení fokusu po Escape, klávesnicové nastavení šířky a čitelnost potvrzovacího tlačítka. Přehrání dřívějších výstupů modelů ověřilo úpravu kapitoly a funkce finanční aplikace bez dalšího volání AI.

## Měření přesných editací a výkonu

Při třech živých editacích pro každý model byl požadován strukturovaný návrh nad přiloženou aktuální revizí. Vstupy byly český HTML popisek `Partka (Kč) → Částka (Kč)`, CSS `background: navy → background: teal` a JavaScript rozpočet `1500 → 2200`. Každý výsledek se skutečně aplikoval na kopii zdroje a porovnal se celý soubor i zbývající soubory. Úspěch znamená přesnou očekávanou změnu, nikoli pouze platný JSON.

| Bezplatný model OpenRouteru | HTML | CSS | JavaScript | Výsledek |
| --- | --- | --- | --- | --- |
| NVIDIA Nemotron 3 Nano Omni 30B | 3,6 s · prošlo | 3,9 s · prošlo | 6,2 s · prošlo | 3/3 |
| NVIDIA Nemotron 3.5 Super VL | 4,5 s · prošlo | 10,4 s · prošlo | 5,5 s · odmítnut nesprávný cíl nebo revize | 2/3 |

OpenRouter vykázal celkem 0 USD za všech šest editací i samostatnou tvorbu tří souborů. Katalog v době živého ověření uváděl 392 modelů, z toho 15 s nulovými sazbami. Uvedené počty a časy jsou měření konkrétního běhu. Výsledky tří úloh nepokrývají všechny projekty ani budoucí dostupnost modelů.

Sadu lze zopakovat lokálním skriptem `checks/live-edits.ts` podle [TESTING.md](TESTING.md).

Syntetický benchmark routeru nad 150 modely a 5 000 záznamy dal stejné pořadí při stejných vahách. Medián pěti sérií po 35 voláních klesl z 30,3625 ms na 0,1386 ms na jedno seřazení v Node. Výpočet nově seskupuje historii jedním průchodem. Měření se nevztahuje na odezvu sítě ani modelu. Hlavní databáze si zachovala stávající kompatibilní snímky IndexedDB. Rozdělení do menších záznamů vyžaduje zvláštní migraci a test obnovy.

## Bezpečnost a zbývající práce

- Před vydáním prošel scan verzovaných souborů a klientského sestavení. Kontrola nenašla uložené klíče, kopii lokální konfigurace ani výskyt nakonfigurovaných tajných hodnot ve 42 klientských souborech.
- Server posílá bezplatným trasám OpenRouteru nulové cenové stropy a v režimu FREE ONLY odmítá nenulovou nebo neznámou cenu. Výměna služby vyžaduje její povolení a souhlas s odesláním kontextu. Agent zachovává limity počtu požadavků, tokenů a opravných pokusů.
- GitHub zápis vyžaduje aktuální revizi, viditelnost a samostatnou větev. Externí souhlas má viditelný cíl. Živé návrhy commitů a PR z VibeDesku patří do samostatného výslovně schváleného testovacího repozitáře.
- Uložené hodnoty náhledu používají klíč určený rodičem podle projektu a aplikace. Rodič ověřuje okno, neprůhledný původ, identifikátor sestavy, formát a limit 64 položek a 64 000 bajtů. Identifikátor vymezuje běžící rámec. Naplněné hodnoty ostatních aplikací a hlavního VibeDesku se do rámce nepředávají. Uživatel může každou sadu náhledových dat vymazat.
- Sandbox běží bez stejného původu a bez oprávnění k nativním vyskakovacím dialogům. Spuštění kódu probíhá v prohlížeči. Izolace neřeší vyčerpání CPU či paměti. Funkční kontrola se opírá o skutečný DOM, její výsledek proto nemá váhu nezávislého bezpečnostního auditu.
- Generovaný graf z původního nezávislého projektu se může chovat jinak. Kontrolovaný živý test zde použil nový projekt a dva konkrétní vstupy. U rozsáhlých aplikací přidej vlastní funkční kontroly a průchod náhledem před přijetím změny.
- Pro finální vydání zbývá praktické ověření Windows, delší provoz s reálnými daty, případný živý zápis z aplikace na schváleném testovacím repozitáři a ostrý test lokálního modelu Ollama. UI a UX z `claude/ui-ux` začleň až po společném průchodu v oddělené větvi. [Postup instalace a aktualizace](DEPLOYMENT_GUIDE.md)
