# Testy modelů ve VibeDesku 1.3

## Metodika

V **Nástroje Pro → Testy modelů** vyber připojenou službu, načti bezplatné modely a spusť jeden test. Test používá vestavěná data a výstupní strop 1 600 tokenů. Výsledek se uloží k projektu. Měří se čas do prvního textu a celkový čas. Tokeny a cenu lze zobrazit, pokud je poskytovatel dodá.

| Úloha | Kritérium |
|---|---|
| Jednoduchá HTML aplikace | Platná operace, zdroj index.html, tlačítko a požadovaný text |
| Více souborů | Dokončený blokový výstup, index.html a vazba na script.js |
| Oprava JS | Cílená oprava názvu proměnné a shoda zbytku zdroje |
| Jedna kapitola | Přesná změna čísla při zachování druhé kapitoly |
| Tabulka | Platný zápis a vyhodnocení vzorce na 9 |
| Analýza kódu | Čas a doručení odpovědi. Správnost posuzuje člověk |

Jde o ověření struktury a výsledku podle pravidel výše. Benchmark nespouští vygenerovaný JavaScript. Samostatný test živého náhledu používá sandbox.

## Naměřený bezplatný vzorek

Dva pojedinělé požadavky 19. prosince 2026 přes přihlášenou produkční bránu v Cloud na místním portu. Obě úlohy žádaly vyplnění A1 = 2 a A2 = 7 a vzorec SUM(A1:A2) v A3. Časy zahrnují práci serveru a síť k poskytovateli. Toto měření neodhaduje univerzální rychlost nebo kvalitu modelu.

| Zvolený model | Skutečný model podle SSE | První text | Celkem | Vstup / výstup | USD | Výsledek |
|---|---|---:|---:|---:|---:|---|
| Nemotron 3.5 Super VL (free) | nvidia/nemotron-3.5-super-vl:free | 4 507 ms | 6 380 ms | 640 / 348 | 0 | Platná operace a požadovaný vzorec |
| openrouter/free | nvidia/nemotron-3-ultra-550b-a55b:free | 4 764 ms | 5 253 ms | 640 / 239 | 0 | Platná operace a požadovaný vzorec |

Další živé ověření vytvořilo a upravilo HTML v prohlížeči a zpracovalo delší aplikaci v samostatných blocích. Rozsah a ceny jsou v CHRISTMAS_RELEASE_REPORT.md. Každý živý požadavek zde byl odeslán s příznakem free a serverovým stropem OpenRouteru. Ostatním modelům nepřiřazujeme skóre.

## Připojení a dostupnost

Nastav serverové hodnoty podle .env.example. Restartuj server a použij **Poskytovatelé AI → Test připojení**. Katalogy mohou obsahovat modely, které nejsou pro daný účet dostupné k inferenci. V kapacitách se zobrazuje jen potvrzené metadata, například okno, maximum výstupu, Vision, JSON schema, tool calling nebo reasoning. Chybějící údaje považuj za neznámé. Zobrazení schopnosti v katalogu nezaručuje, že ji VibeDesk vykonává. Volání libovolných modelových nástrojů aplikace nepředává.

| Poskytovatel | Vlastní připojení | Aktuálně ověřeno |
|---|---|---|
| OpenRouter | OPENROUTER_API_KEY. Bearer autentizace. Modely čteme dynamicky, ceny a modalitu z katalogu, kvóty se mění podle účtu. | Klíč, katalog, SSE, nulové náklady, 2 konkrétní modely. Obrazový vstup a JSON schema mají řízené testy. [Dokumentace](https://openrouter.ai/docs/api-reference/overview) |
| Gemini | GEMINI_API_KEY v rozhraní OpenAI compatibility. Limity a režim sdílení dat se liší podle tarifu a modelu. | Autentizace katalogu v mocku. Živý účet chybí. [Kompatibilita](https://ai.google.dev/gemini-api/docs/openai) · [Limity](https://ai.google.dev/gemini-api/docs/rate-limits) |
| Groq | GROQ_API_KEY. Parametry a výstup se liší podle modelu. Ověř kvótu přímo v účtu. | Směrování katalogu a blokace neznámých cen v mocku. [Kompatibilita](https://console.groq.com/docs/openai) · [Limity](https://console.groq.com/docs/rate-limits) |
| Cerebras | CEREBRAS_API_KEY. Podmínky účtu a kredity stanoví poskytovatel. | Katalog v mocku. [Chat Completions](https://inference-docs.cerebras.ai/api-reference/chat-completions) · [Limity](https://inference-docs.cerebras.ai/support/rate-limits) |
| NVIDIA NIM | NVIDIA_API_KEY pro přímé integrate.api.nvidia.com. Je oddělený od NVIDIA modelů přes OpenRouter. | Katalog v mocku. [LLM API](https://docs.api.nvidia.com/nim/reference/llm-apis) |
| Ollama | OLLAMA_ENABLED=1, schválené názvy v OLLAMA_LOCAL_MODELS a lokální port 11434. Povol pouze nainstalovaný model a vypni cloud v konfiguraci Ollamy. | Skutečná lokální trasa serveru proti simulované službě Ollama. Odvozování na skutečné Ollamě zde nebylo dostupné. [Kompatibilita](https://docs.ollama.com/openai) |
| OpenAI | OPENAI_API_KEY. Cena podle modelu, limity podle účtu a projektu. | Katalog v mocku. [API](https://developers.openai.com/api/docs/guides/rate-limits) |
| Vlastní endpoint | CUSTOM_BASE_URL v HTTPS a CUSTOM_API_KEY. Konfigurace patří pouze správci. | Katalog a validace v mocku. |

Podpora SSE, multimodality, struktury, reasoning, limitů vstupu a výstupu je u přímých služeb modelová a někdy účtová. VibeDesk umí jejich kompatibilní katalog. Dokud poskytovatel nedodává ověřitelnou cenu, generování v 1.3 zablokuje i při existenci zkušebního kreditu nebo tarifu zdarma. Automatický běh používá jen OpenRouter s nulovou cenou nebo explicitně nastavenou lokální Ollamu. Zapnutí DESK_ALLOW_PAID=1 dovolí ručně potvrzený požadavek na OpenRouteru se známou cenou.
