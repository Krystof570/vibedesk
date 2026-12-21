# VibeDesk 2.1 · Real Intelligence a integrace

Kandidát `2.1.0-rc.1` navazuje na `2eacc4a`. Rozpracovaná 2.1 byla uložena do `release/v2.1-real-intelligence`. Větev `release/v2.1-complete-integration` zahrnuje obě historie, včetně Claude `1bd9bdf`. Starší změny Claude byly integrovány už ve verzi 1.7. Konflikty v editoru, chatu a vrstvách stylů využily aktuální rozvržení 2.1. Nová maximalizace ponechává jeden živý iframe a zachovává stav náhledu po návratu.

## AI, kontext a kvalita

- Katalog llama.cpp používá pevnou loopback adresu a povolené místní modely. Gemini vyžaduje publikovanou nulovou cenu konkrétního modelu pro Free, aktuální katalog a ověření vypnuté fakturace projektu, kterému skutečně patří daný klíč. Přehled ověřených podmínek a postup připojení jsou v [dokumentaci poskytovatelů](docs/v2.1/PROVIDERS_CS.md).
- Krátké české úpravy typu „Promítni novou službu do ceníku“ najdou relevantní soubory i při anglických názvech. Vedlejší úryvky mají menší rozpočet. Agent po přerušení předá konkrétní důvod selhání, zachová dosavadní plán, revize a hotové dávky.
- Plán rozlišuje navigační odkazy mezi HTML stránkami a skutečné závislosti při sestavení. Zadání aktuální dávky výslovně vyžaduje sjednané ES exporty a standardní `script type=module`. Kompatibilní model dostane schéma plánu. Chybný plán může ukázat pole, které neprošlo validací.
- Testy modelů rozlišují funkční ověření, ruční posouzení a nedostupnost. HTML test klikne na skutečný ovládací prvek a ověří stav před a po akci. Výsledky ověřených úloh mají omezenou váhu při směrování příbuzných úloh.
- Zachycení náhledu v kompatibilním Chromium omezuje stopu na jediný sandboxovaný iframe. Ostatní prohlížeče mohou přiložit vlastní snímek. Posouzení snímku vyžaduje potvrzení konkrétního Vision požadavku. Zjištění se validují, navržené úpravy patří ke stejné revizi a přijetí vyžaduje průchod dostupných kontrol. Uživatelský výběr karty Chrome byl v regresním scénáři simulovaný. Izolovaný browser test a kliknutí po opravě byly skutečné.

## Živé benchmarky

Pokusy pracovaly s fiktivními daty, schválenými bezplatnými modely a normálním rozhraním VibeDesku. Místní Qwen3 4B Instruct 2507 běžel přes llama.cpp na dvou CPU vláknech, s kontextem 16 384 a kvantizací Q4_K_M. Služba běžela jen na loopback portu s privátním klíčem. Lokální inference neúčtuje poplatek za API. Účet Google s ověřitelnou fakturací nebyl připojený pro živý test.

- OpenRouter po obnovení kvóty v krátké odpovědi vrátil HTTP 200 a přesné české „ověřeno“. Vykázal 55 vstupních a 4 výstupní tokeny a 0 USD.
- První pokus Studio Pramen přes Nemotron 3.5 Super VL trval 136 s a spotřeboval 3 požadavky, 6 121 vstupních a 8 648 výstupních tokenů, 0 USD. Ověřený plán měl 13 souborů. Validace odhalila chybějící exporty `init` a `validateForm` ve `script.js`. Nebyla přijata žádná neplatná dávka.
- Druhý pokus se stejným modelem skončil u neplatného plánového výstupu po 165 s, 2 požadavcích, 4 343 vstupních a 6 543 výstupních tokenech, oba za 0 USD. Zpřesnili jsme schéma odpovědi a způsob, jakým benchmark čeká na skutečný stav opravy.
- Qwen v krátké české úloze vrátil 129 vstupních a 3 výstupní tokeny za přibližně 18,4 s včetně čekání na místní slot. Odpověď nesplnila předepsaný jednoslovný výsledek. Tato úloha opravdu prošla VibeDeskem a nebyla simulovaná.
- Vision test modelu Gemma 4 přes OpenRouter zastavil HTTP 429. Výsledek obrazové analýzy se neposuzoval.

## Reprodukce

Na místním VibeDesku nastav prostřednictvím soukromé `.env.local` pouze ověřené bezplatné poskytovatele. Skripty využívají přihlášení do VibeDesku, prohlížeč Chromium a fiktivní vstupy. Neměň hlavní relaci prohlížeče, skripty mají vlastní kontext.

```sh
ENGINE_SITE=http://127.0.0.1:3072 node --env-file=.env.local checks/model-quality-live.mjs LlamaCpp qwen3-4b-instruct-2507 czech html document
ENGINE_SITE=http://127.0.0.1:3072 ENGINE_BACKUP=./test-results/clinic.json node --env-file=.env.local checks/engine-live.mjs D
```

Pro uložení skutečného výsledku lze zadat `ENGINE_SCREENSHOTS` a `ENGINE_ZIP` do soukromé složky. Podklady pro všech deset navazujících změn a kontrolní kritéria jsou v [zadání Studio Pramen](docs/v2.0/CLINIC_BENCHMARK_CS.md).
