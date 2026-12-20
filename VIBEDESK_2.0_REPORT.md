# VibeDesk 2.0 Advanced Intelligence & Autonomous Workspace

Kandidát `2.0.0-rc.1` navazuje na VibeDesk 1.7 z commitu `fa9a1f4`. Vývoj probíhá ve větvi `release/v2.0-advanced-intelligence`. [Výchozí report 1.7](VIBEDESK_1.7_REPORT.md)

## Fáze 1 · režimy, modely a rozpočet

Instant používá přímý postup a pro obyčejnou otázku omezuje výstup. Thinking před odpovědí vyžaduje kontrolu předpokladů a může použít střední úroveň uvažování tam, kde ji model skutečně nabízí. Deep Work rozšiřuje stávající frontu. Po jednorázovém souhlasu pokračuje po uložených krocích s omezením počtu požadavků, tokenů a pokusů o opravu. Jednotlivé role využívají instrukce a existující fáze. Samostatná volání vznikají podle potřeby kroku.

Router porovnává zaznamenané výsledky úloh stejného typu, rychlost, uvažování, ceny a podporované parametry. Stav nezískává body za marketingové názvy. Neznámá vzdálená cena zůstává blokována. Automatický běh používá FREE ONLY. LM Studio přibývá jako volitelný lokální adaptér na pevné adrese, pouze pro explicitně povolené modely. Skutečná lokální inference LM Studio čeká na ověření.

Ověřeno na katalogu OpenRouteru. Endpoint vrátil 392 položek, z nich 15 s nulovou ceníkovou sazbou. Nemotron 3.5 Super VL Free byl při skutečném požadavku omezen denní kvótou, HTTP 429 a Retry-After 15 234 s. Požadavek neměl vykázané tokeny ani náklady. Gemini, Groq, NVIDIA a Hugging Face byly prověřeny z oficiální dokumentace. Bez ověření konfigurace konkrétního účtu zůstávají ceny jejich vzdálených modelů neznámé.

[OpenRouter](https://openrouter.ai/docs/api/reference/limits) · [Gemini](https://ai.google.dev/gemini-api/docs/openai) · [Groq](https://console.groq.com/docs/rate-limits) · [NVIDIA](https://docs.api.nvidia.com/nim/reference/llm-apis) · [Hugging Face](https://huggingface.co/docs/inference-providers/en/pricing) · [Ollama](https://docs.ollama.com/openai) · [LM Studio](https://lmstudio.ai/docs/developer/openai-compat/models)

Čistá instalace, lint, typecheck a build prošly. Vitest 63/63. Tři cílené Playwright testy prošly, včetně řízeného Deep Work s přesně dvěma simulovanými AI požadavky.
