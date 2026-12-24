# 4.1.0-rc.1

- Přesnější vysvětlení limitů API, zohlednění kvóty, programování a podpory nástrojů při výběru modelu.
- Desktop umí předat vybrané části projektu oficiálnímu Codex CLI. Web a Desktop přijmou externí návrh po kontrole revize a schválení.
- NVIDIA Build pro prototypy, katalog Cloudflare a průvodce dostupností služeb. Bez automatického povolení placených přístupů.
- Místní šablona pro úpravy VibeDesku s verzí sestavení, exportem a návodem na fork.
- [Živé testy a omezení](VIBEDESK_4.1_REPORT.md) · [Instalace](VIBEDESK_4.1_START.md)

---

# Verze 1.4.0-rc.1

## 1.6.0-rc.1

- Místní inkrementální index rozpoznává deklarace, odkazy a závislosti a poskytuje kontext Agent Studiu.
- Projektové zadání se uchovává s identifikátory a přiřazuje se k dávkám. Kontext kroků obsahuje rozhraní závislostí a úplné znění přiřazených požadavků.
- Agent připravuje vícekrokové změny existujících aplikací. Na stejnou revizi se uloží až po schválení sloučeného návrhu.
- Projektová paměť zobrazuje více oblastí a používá výslovný souhlas a filtr citlivých řádků. Testy lze spustit v nastavené šířce náhledu.


## 1.5.0-rc.1

- Agent Studio rozděluje vznik větší statické aplikace do plánu závislostí a uložených dávek. Každý krok má vlastní kontrolu rozsahu. Celý návrh má diff a potvrzení.
- Automatický výběr pro velké projekty bere v úvahu použitelný výstup, dostupnost a skutečné chyby v uvažování a generování. Bezplatnou cenu dál ověřuje server.
- Izolovaný náhled umí uložit, opakovat a obnovit testovací kroky. Selhání ukáže očekávanou a skutečnou hodnotu a lze z něj připravit opravu pro ruční schválení.
- Fronta zobrazuje hotové soubory, závislosti a spotřebu podle požadavků. Chat zobrazuje skutečný čas a jméno generovaného souboru během přenosu.


- Přesná místní náhrada potvrzená v diffu, ukotvení náhrad ve výběru a atomické úpravy více připojených souborů. Formátové chyby mají popis a cílený opravný pokyn.
- Router zohledňuje míru platných návrhů, latenci, typ úkolu, strukturované výstupy a dočasnou nedostupnost modelu nebo poskytovatele.
- Izolovaný náhled umí volitelné ukládání hodnot pro konkrétní aplikaci, vymazání uložených dat, kontrolu textu po kliknutí a zobrazení předchozího funkčního sestavení při syntaktické chybě.
- Potvrzení, vstupní dialogy a návrat fokusu jsou součástí VibeDesku. Editor má lokální záložky souborů a panely lze měnit i pomocí klávesnice.

# Verze 1.3.2-rc.1

- Zpráva 429 v SSE přenáší dobu čekání. Stránka ji drží i po reloadu. Dočasný výpadek modelu se rozpozná také ve strukturovaných metadatech. Opakovaná chyba před prvním znakem ponechá poslední rozpracovanou odpověď.
- Neplatný dočasný GitHub token se odpojí a panel umožní nové připojení. Potvrzení zápisu vyžaduje konkrétní větev, stejnou revizi a viditelnost. Tajný údaj v názvu commitu se odmítne.
- Chat vybírá historii od nejnovějších zpráv, omezuje frekvenci vykreslování příchozího textu a využívá znovu již vykreslený Markdown.
- Spouštěč kontroluje Node, npm, port, závislosti a sestavení. První spuštění vytvoří `.env.local` ze šablony. Příkaz `--repair` vynutí obnovu závislostí a sestavení.

# Verze 1.3.1 Stability

- Běžná hlášení se zobrazují v jediném zavíratelném panelu. Nový pokus o uložení po chybě IndexedDB používá poslední rozpracovanou verzi. Konflikt mezi kartami nabízí export vlastní práce.
- Přerušení streamu umožňuje pokračovat bez opětovného generování dokončených souborů. Souběžné odeslání je blokované a klient respektuje čas dalšího pokusu při HTTP 429. Nedostupnost modelu je rozlišena i po zahájení SSE.
- AI umí navrhnout smazání připojeného souboru. Změna vyžaduje potvrzení a lze ji vrátit z historie. Nedokončený soubor ani nesouhlasící revize nemohou přepsat zdroj.
- Potvrzení GitHub zápisu se vztahuje na zkontrolovanou revizi a viditelnost. Ochrana soukromých údajů kontroluje známé formáty i skutečně nastavená tajemství.

# Verze 1.3.0 Christmas Release

- Spouštěč Windows a lokální produkční režim. Manuál trvalého provozu, migrace, kontrolní seznam a manifest.
- Serverový režim FREE ONLY, blokování neznámé ceny, limit skutečné velikosti požadavků, omezený výstup agenta a nastavitelná doba lokálního přenosu.
- Agent s automatickým plánem, limity, výběrem úryvků, lokálními checkpointy a obnovou po kvótě. Ruční autorizace externích změn zůstala.
- Volba náhradního poskytovatele, kratší odesílaná historie a pokračování podle seznamu dokončených souborů.
- Akce nad výběrem dokumentu včetně opakovaných úryvků, fokus, textový import PPTX a kontrola obsahu exportů.
- Kompilace Reactu a TypeScriptu v prohlížeči, editace zdroje, zvýraznění prvku a zobrazení rozměrů a stylů.
- Volitelný Brave Search, testovací centrum bezplatných modelů, ukázková prezentace a vánoční průvodce.

# Verze 1.2.0 Pro

- Osm konfigurací poskytovatelů, směrování podle účelu, Spotřeba AI, jednorázová příloha Vision, lokální vyhledávání a paměť projektu.
- Režimy ASK, PLAN, EDIT, AGENT, REVIEW a DEBUG, obnovitelná fronta, historie úkolů, body obnovy s porovnáním, vlastní asistenti, knihovna promptů a zkratky.
- Úvodní přehled a Business Workspace. Výběr prvků v izolovaném náhledu, diagnostika kódu, jednorázový návrh opravy, formátování a hromadné změny.
- Rozpracované vizuální úpravy dokumentu, obsah, poznámky, záporné hodnoty v tabulkách, prezentace s tématy a editovatelným exportem PPTX.
- Rozšíření GitHubu o porovnání, kontroly a přenos issue do fronty. Volitelné vyhledávání na české Wikipedii a adaptér statického Preview Vercelu.
- Opravy obnovy kontextu, volby náhradního modelu, přepnutí po DEBUG, ověření klíče, prvního kliknutí v náhledu a zranitelné závislosti exportu. Podrobnosti a hranice ověření jsou v NIGHTLY_REPORT.md.

# Verze 1.1.1

Pokyny v chatu připraví uložení položky na GitHub. Přibyl výběr změn, připojení na dobu relace a odkaz na výsledek. Nově generovaný samostatný index.html už nepřebírá pomocné soubory z prázdné šablony.

# Změny ve verzi 1.1.0

- Generování rozlišuje limit modelu, timeout, přerušení, chybu poskytovatele a ruční zastavení. Zobrazuje dobu, model a dostupné údaje o spotřebě.
- Přibyly bloky pro více souborů, pokračování, nové odeslání a přesná náhrada s volitelným schématem.
- Místní data mají ochranu proti přepisu jinou kartou, stav zápisu a možnost opakovat vrácenou úpravu.
- Pracovní plocha dostala záložky, celou obrazovku, přehled návrhů, barevné bloky kódu a úpravy pro telefon i klávesnici.
- Náhled má dočasnou paměť, lokální obsluhu formuláře a potvrzované stažení CSV/JSON.
- Přibyly testy přerušení, obnovy, staršího úložiště, oprávnění a skutečných výstupů modelů. Příčiny a rozsah ověření uvádí AUDIT_REPORT.md.
