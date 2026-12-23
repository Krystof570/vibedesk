# Stav integrací VibeDesk 4.0

| Služba | Stav | Připojení a náklady |
| --- | --- | --- |
| OpenRouter API | Implementovaná, ale živě neověřená | Vlastní klíč. Server ověřuje nulovou cenu a odesílá nulový cenový strop. [Limity](https://openrouter.ai/docs/api/reference/limits) |
| OpenRouter OAuth PKCE | Implementovaná, ale živě neověřená | Oficiální připojení účtu z HTTPS webu. Výsledný klíč je omezený stejnými pravidly FREE ONLY jako ručně vložený klíč. [Oficiální SDK](https://github.com/OpenRouterTeam/typescript-sdk/blob/main/src/funcs/oAuthCreateAuthorizationUrl.ts) |
| Google účet pro přihlášení do Webu | Implementovaná, ale živě neověřená | Volitelný OAuth na HTTPS se seznamem schválených účtů. Připojení Gemini se nastavuje samostatně. [Návod](GOOGLE_LOGIN_GUIDE.md) |
| Google Gemini API | Implementovaná, ale živě neověřená | Vlastní klíč a serverové ověření projektu, klíče a vypnuté fakturace. [Ceník](https://ai.google.dev/gemini-api/docs/pricing) |
| Groq | Částečně implementovaná | Ověření klíče a katalogu. API katalog neposkytuje spolehlivý důkaz bezplatného tarifu před uskutečněním požadavku. Generování je blokované. [Limity](https://console.groq.com/docs/rate-limits) |
| Anthropic Claude API | Částečně implementovaná | Vlastní Anthropic API klíč a oficiální seznam modelů. Katalog nemění náklady účtu. Generování je blokované v FREE ONLY. [Oficiální SDK](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/resources/models.ts) |
| Ollama, LM Studio, llama.cpp | Implementovaná, ale živě neověřená | Desktop načte katalog pevné místní služby a uživatel potvrdí konkrétní lokálně provozovaný model. Lokální běh spotřebovává zdroje zařízení. [Ollama](https://docs.ollama.com/) · [LM Studio](https://lmstudio.ai/docs/) · [llama.cpp](https://github.com/ggml-org/llama.cpp) |
| Cerebras, NVIDIA, OpenAI | Částečně implementovaná | Serverově nakonfigurovaný klíč a existující diagnostický katalog. Chybí důkaz ceny pro bezpečný automatický výběr. |
| Vlastní OpenAI-compatible endpoint | Částečně implementovaná | Loopback v Desktopu používá pevné místní porty. Vzdálený katalog je správcovský, omezený na veřejnou IPv4 a platné HTTPS bez přesměrování. Generování z tohoto vzdáleného katalogu je blokované. |
| Claude Code, OpenAI Codex | Pouze externí předání úkolu | Desktop umí detekovat známé spustitelné soubory v systémové cestě. Předání probíhá ručně zkopírováním zadání do oficiálního klienta. Klient spravuje přihlášení, oprávnění a účtování. [Claude Code](https://code.claude.com/) · [Codex](https://developers.openai.com/codex/) |
| Google Antigravity | Pouze externí předání úkolu | Odkaz na oficiální prostředí a ruční přenos zadání. VibeDesk nespouští agenta a nepřebírá jeho autentizaci. [Antigravity](https://antigravity.google/) |
| GitHub Models, Mistral, Cloudflare Workers AI, SambaNova, Gemini CLI, Aider, OpenCode, Continue | Nepodporovaná | V tomto vydání nemají ověřený adaptér. |

Cloudové účty, API klíče, lokální modely a externí nástroje mají oddělené chování. VibeDesk dál vynucuje FREE ONLY i v automatickém režimu. Webové přihlášení neumožňuje přenos cizího předplatného. Směrovač pro automatické úkoly respektuje ověřené ceny, režim Local, omezení kontextu, výsledky předchozích pokusů a kvóty, pokud jsou známé. Claude Code, Codex ani Antigravity nedostávají přístup k projektu přes rozhraní VibeDesku.
