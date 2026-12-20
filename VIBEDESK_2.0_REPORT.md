# VibeDesk 2.0 Advanced Intelligence & Autonomous Workspace

Kandidát `2.0.0-rc.1` navazuje na VibeDesk 1.7 z commitu `fa9a1f4`. Vývoj probíhá ve větvi `release/v2.0-advanced-intelligence`. [Výchozí report 1.7](VIBEDESK_1.7_REPORT.md)

## Fáze 1 · režimy, modely a rozpočet

Instant používá přímý postup a pro obyčejnou otázku omezuje výstup. Thinking před odpovědí vyžaduje kontrolu předpokladů a může použít střední úroveň uvažování tam, kde ji model skutečně nabízí. Deep Work rozšiřuje stávající frontu. Po jednorázovém souhlasu pokračuje po uložených krocích s omezením počtu požadavků, tokenů a pokusů o opravu. Jednotlivé role využívají instrukce a existující fáze. Samostatná volání vznikají podle potřeby kroku.

Router porovnává zaznamenané výsledky úloh stejného typu, rychlost, uvažování, ceny a podporované parametry. Stav nezískává body za marketingové názvy. Neznámá vzdálená cena zůstává blokována. Automatický běh používá FREE ONLY. LM Studio přibývá jako volitelný lokální adaptér na pevné adrese, pouze pro explicitně povolené modely. Skutečná lokální inference LM Studio čeká na ověření.

Ověřeno na katalogu OpenRouteru. Endpoint vrátil 392 položek, z nich 15 s nulovou ceníkovou sazbou. Nemotron 3.5 Super VL Free byl při skutečném požadavku omezen denní kvótou, HTTP 429 a Retry-After 15 234 s. Požadavek neměl vykázané tokeny ani náklady. Gemini, Groq, NVIDIA a Hugging Face byly prověřeny z oficiální dokumentace. Bez ověření konfigurace konkrétního účtu zůstávají ceny jejich vzdálených modelů neznámé.

[OpenRouter](https://openrouter.ai/docs/api/reference/limits) · [Gemini](https://ai.google.dev/gemini-api/docs/openai) · [Groq](https://console.groq.com/docs/rate-limits) · [NVIDIA](https://docs.api.nvidia.com/nim/reference/llm-apis) · [Hugging Face](https://huggingface.co/docs/inference-providers/en/pricing) · [Ollama](https://docs.ollama.com/openai) · [LM Studio](https://lmstudio.ai/docs/developer/openai-compat/models)

Čistá instalace, lint, typecheck a build prošly. Vitest 63/63. Tři cílené Playwright testy prošly, včetně řízeného Deep Work s přesně dvěma simulovanými AI požadavky.

## Fáze 2 · konverzace a původ kontextu

Krátký navazující pokyn může použít otevřenou aplikaci, poslední přijatý výsledek nebo jednoznačně pojmenovanou položku. VibeDesk místně vybere omezený úryvek s revizí. Před odesláním ukáže názvy vybraných zdrojů. Pokud mezi několika položkami chybí jednoznačný cíl, požádá o upřesnění bez volání AI. Příkaz „Vrať poslední změnu“ používá stávající historii a je vratný přes Znovu.

Důležité věty uživatele mimo běžné okno chatu lze vrátit do kontextu doslova v samostatném znakovém rozpočtu. Použitá místa jsou dohledatelná podle čísla zprávy a v dialogu Kontext se dají vypnout. Plány dál drží původní požadavky zvlášť. Vyhledávání a výběr úryvků běží místně, starší interní odpovědi a rozpracované přenosy se k novému zadání nepřidávají.

Šest cílených scénářů Playwright prošlo. Ve 30 výměnách se simulovaným poskytovatelem zůstalo první přesné pravidlo dohledatelné a historie se obnovila po reloadu. Změna stylu z krátkého pokynu proběhla po vyžádání souhlasu. Následný návrat neposlal další AI požadavek.

## Fáze 3 · vícestránkový náhled a skutečné vizuální podklady

V izolovaném náhledu fungují odkazy mezi místními stránkami, kotvy, přepínač stránky a relativní styly a skripty včetně podadresářů. Přesun souboru zohledňuje statické odkazy mezi stránkami. Diagnostika uvádí chybějící cíle. Náhled nezískal síťový přístup, cookies ani přístup k hostitelským souborům. Formulář v regresním scénáři ověřuje místní vstup a výsledek.

Místní kontrola měří přetečení, přítomnost hlavního nadpisu, popisky formulářových polí, alternativní text a kontrast u měřitelných jednobarevných textů. Odlišuje měření DOM od vyhodnocení skutečného snímku. Dva vybrané screenshoty se v prohlížeči spojí do jednoho JPEG s označeným pořadím. Externímu modelu se odešlou až po potvrzení jednoho požadavku. Ověřen je skutečný přenos dvojice snímků v prohlížeči se simulovanou odpovědí Vision. Modelový úsudek v této relaci zůstává k ověření.

Deep Work spouští dostupné skutečné kontroly izolovaného návrhu při otevření schvalovacího dialogu. Kontrola je založená na chování nebo stavu DOM. Živý náhled při přesunu obsahu po odstranění diagnostiky čeká na vykreslení rodičovského rozvržení. Při opravě zdroje zůstává poslední platný náhled k dispozici.
