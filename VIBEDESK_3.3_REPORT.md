# VibeDesk 3.3 · Poskytovatelé a průvodce

Kandidát `3.3.0-rc.1` vychází z `a961d7beaeab86fae88c4ae3ef8b96cf35e0ca98`. Pracovní větev `release/v3.3-multi-provider` je oddělená od vydání 3.2.

## Provoz a zjištění

- Ve verzi 3.2 mohl HTTP 429 znamenat vyčerpanou denní kvótu bezplatných modelů, dočasný limit účtu nebo trasy, případně minutový limit samotného VibeDesku. Bez záznamu konkrétní odpovědi a údajů účtu zůstává příčina hlášeného produkčního problému neověřená. Katalog a chat dříve sdílely limit na proces. Každý nyní používá vlastní rozpočet. [Limity OpenRouteru](https://openrouter.ai/docs/api/reference/limits)
- Režim Auto hodnotí vhodnost kontextu, výstupní kapacitu, podporu obrázků a strukturovaných odpovědí a historii latence, úspěšnosti a funkčních kontrol. Kandidáty schvaluje server podle ceny. V rámci jednoho kroku lze zkusit až tři služby a každou nejvýše jednou. Ručně vybraný model zůstává na vybrané trase. VibeDesk nepředstírá přesný zůstatek kvóty, pokud jej služby neposkytly.
- Server respektuje `Retry-After` a pamatuje si poruchy podle klíče a podle typu chyby i modelu. Po opakování prodlužuje odstup a přidává náhodnou odchylku. Odstup na Vercelu je lokální pro jednu instanci. Uživatelský prohlížeč si čekání pamatuje i po obnově stránky. Potvrzený kontext a uložené dávky zůstávají při přepnutí nebo obnově. Neúplný stream nedostane oprávnění měnit soubory.
- Průvodce umožňuje připojení bez terminálu a podporuje oddělené relace. Správce nastaví heslo, HTTPS origin a tajný klíč relace. Nový uživatel přidá vlastní klíč v prohlížeči. Hodnoty se zapečetí do šifrovaných cookies přihlášené relace. Po odhlášení nebo nejvýše osmi hodinách je uživatel vloží znovu. [Příručka](USER_GUIDE_CS.md) · [Ochrana klíčů](SECURITY.md) · [Preview a proměnné prostředí](DEPLOYMENT_GUIDE.md)

## Poskytovatelé a ověření

| Služba | Stav adaptéru a režimu FREE ONLY |
| --- | --- |
| OpenRouter | Ověření klíče přes API a generování z nulového katalogu s nulovým cenovým stropem. Vyčerpání denní kvóty a chyby streamu jsou pokryty simulacemi. [API a limity](https://openrouter.ai/docs/api/reference/limits) |
| Gemini API | Ověření, že použitý klíč patří konkrétnímu nefakturovanému projektu, a průnik s povolenými modely v živém katalogu. Simulace pokrývá sdílení relace s OpenRouterem, generování i zablokování po zapnutí fakturace. [Modely](https://ai.google.dev/gemini-api/docs/models) · [Ceny](https://ai.google.dev/gemini-api/docs/pricing) · [Limity](https://ai.google.dev/gemini-api/docs/rate-limits) |
| Groq | Přihlášení klíčem a katalog přes rozhraní kompatibilní s OpenAI. Cena konkrétního požadavku ani tarif účtu se v dostupném katalogu neprokazují. Server blokuje generování. HTTP 429 u Groq je ověřeno na simulované trase pro směrovač. [API](https://console.groq.com/docs/openai) · [Limity](https://console.groq.com/docs/rate-limits) |
| Cerebras, Mistral, SambaNova, Cloudflare Workers AI | Pro generování nebyla ověřena trvale dostupná fakturačně bezpečná konfigurace. Cerebras zůstává v existujícím diagnostickém katalogu. Další adaptéry zatím nebyly přidány. [Cerebras](https://inference-docs.cerebras.ai/support/rate-limits) · [Mistral](https://mistral.ai/pricing) · [SambaNova](https://docs.sambanova.ai/) · [Cloudflare](https://developers.cloudflare.com/workers-ai/platform/pricing/) |

Cloud odmítl HTTPS tunely k poskytovatelům, oficiálním dokumentacím a hostingu. Současné tarify a kvóty služeb nebylo možné znovu porovnat s jejich aktuálními stránkami. V prostředí nebyly nastavené testovací klíče pro OpenRouter, Groq ani Gemini a chyběl přístup k nasazení na Vercel. Živé generování, provoz služeb s účtem příjemce a izolované Vercel Preview zůstávají před dokončením předání k ověření. Stávající produkční nasazení nebylo upraveno.

## Výsledky ověření

| Kontrola | Výsledek |
| --- | --- |
| Node 24, `npm ci`, lint, typecheck a produkční build | Prošly |
| Vitest | 102/102 |
| Chromium Playwright | 85/85, včetně čtyř nových scénářů pro 3.3 |
| Produkční build na místním HTTPS | Prošlo přihlášení, ochrana původu, FREE ONLY, kompilátor náhledu a odstranění session cookie |
| Audit produkčních a úplných závislostí | 0 známých zranitelností v obou průchodech |
| Živé modely a Vercel Preview | Neověřené |

Chromium potvrdilo práci s existujícími projekty a dokumenty, zachování revizí, exporty, obnovu po chybě streamu, mobilní ovládání a návrh vícestránkového webu agenta. Modelový HTTP 429 bez času obnovení pozastaví konkrétní model. S časem obnovy chrání odstup poskytovatele pro daný klíč. Opakování kompletní sady prošlo i v obou scénářích obnovy, které chybně pozastavovala první implementace.

## Reprodukce

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
LANG=C.UTF-8 LC_ALL=C.UTF-8 npm run test:e2e
npm audit --omit=dev
npm audit
```

Nové integrační testy používají fiktivní klíče a řízené odpovědi poskytovatelů. Prohlížečové testy kontrolují skutečné chování webové aplikace v Chromium. Vstupy modelů v těchto scénářích dodaly simulace. Místní HTTPS smoke test používá produkční build a dočasná nastavení relace.
