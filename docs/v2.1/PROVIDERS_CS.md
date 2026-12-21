# Poskytovatelé a bezplatný provoz

Nulová cena se ověřuje pro konkrétní model před odesláním zadání. Katalog, dostupný vybranému účtu, sám o sobě neověřuje kvalitu výstupu ani zbývající kvótu. Po dosažení limitu respektuj čas nového pokusu z odpovědi služby.

| Služba | Podmínka režimu FREE ONLY | Schopnosti a data |
| --- | --- | --- |
| OpenRouter | Ve zveřejněném ceníku musejí být všechny položky nulové. Požadavek zároveň posílá cenový strop 0. OpenRouter dokumentuje pro bezplatné varianty až 20 požadavků za minutu, 50 denně při méně než 10 USD dříve nakoupených kreditů a 1 000 denně od 10 USD. V testu této verze nebyly použity placené modely ani kredity. | Kontext, výstup, uvažování a obrázky určuje konkrétní model a trasa. Zpracování údajů závisí na trase a nastavení účtu. [Limity](https://openrouter.ai/docs/api/reference/limits) · [Data](https://openrouter.ai/docs/guides/privacy/data-collection) |
| Gemini | Ověřuje se přesný API klíč, vypnutá fakturace jeho projektu a výskyt povoleného modelu v katalogu. Minutové a denní limity podle účtu zobrazuje AI Studio. | Modely níže podporují text, obrázky, strukturovaný výstup a uvažování. Obecné podmínky bezplatného použití a regionální pravidla se liší. [Limity](https://ai.google.dev/gemini-api/docs/rate-limits) · [Podmínky](https://ai.google.dev/gemini-api/terms) |
| Groq | Bezplatná úroveň existuje. Limity RPM, RPD a TPM se liší podle modelu a organizace. Katalog zvoleného klíče nepotvrzuje tarif účtu, generování zůstává blokované při neznámé ceně. | Kontext, výstup a nástroje má každý model uvedené zvlášť. [Modely](https://console.groq.com/docs/models) · [Limity](https://console.groq.com/docs/rate-limits) · [Data](https://console.groq.com/docs/your-data) |
| Cerebras | Free a placená úroveň mají rozdílné limity. Katalog a hlavičky limitů neprokazují cenu konkrétního požadavku. | Kontext, maximální výstup, nástroje a strukturované odpovědi závisejí na modelu. [Modely](https://inference-docs.cerebras.ai/models/overview) · [Limity](https://inference-docs.cerebras.ai/support/rate-limits) · [Ochrana dat](https://www.cerebras.ai/privacy-policy) |
| NVIDIA NIM | Katalog a vývojářský přístup nejsou důkazem nulové ceny. Místní provoz NIM má vlastní licenční a technické podmínky. | Nabídka zahrnuje textové a multimodální modely s vlastními limity. [Katalog](https://build.nvidia.com/explore/discover) · [API](https://docs.api.nvidia.com/nim/reference/llm-apis) · [Ochrana dat](https://www.nvidia.com/en-us/about-nvidia/privacy-policy/) |
| Hugging Face Inference Providers | Ceník uvádí 0,10 USD měsíčního kreditu pro Free účet s možností změny. Cena závisí na podkladovém poskytovateli. VibeDesk ho nepoužívá jako bezplatnou automatickou náhradu. | Kontext, nástroje a zpracování dat se liší podle hostitele a modelu. [Ceník](https://huggingface.co/docs/inference-providers/en/pricing) · [Ochrana dat](https://huggingface.co/privacy) |
| Ollama, LM Studio, llama.cpp | Server je dostupný jen na pevné místní adrese. Povolený je pouze přesně zadaný identifikátor nainstalovaného modelu. Výpočet spotřebovává zdroje zařízení. | V této verzi VibeDesk provozuje textové operace s kapacitou zvoleného modelu. Zadání zůstává na stroji běžícím VibeDesk a model. [Ollama](https://docs.ollama.com/faq) · [LM Studio](https://lmstudio.ai/docs/app/offline) · [llama.cpp](https://github.com/ggml-org/llama.cpp/tree/master/tools/server) |

## Gemini

V oficiálním ceníku mají `gemini-3.8-flash`, `gemini-3.1-flash-lite` a `gemini-4-hydrogen` standardní textový vstup i výstup zdarma na úrovni Free. Modelové stránky uvádějí kontext až 1 048 576 tokenů a standardní maximální výstup 65 536 tokenů. VibeDesk používá menší rozpočet úlohy. [Ceník](https://ai.google.dev/gemini-api/docs/pricing) · [Modely](https://ai.google.dev/gemini-api/docs/models)

1. V AI Studiu vyber vlastní projekt bez fakturačního účtu a vytvoř klíč určený pro Gemini API. Ověř **Billing Tier** a **Rate limits** přímo v projektu. [Projekty](https://aistudio.google.com/projects) · [Klíče](https://aistudio.google.com/api-keys)
2. Do soukromé serverové konfigurace ulož `GEMINI_API_KEY` a `GEMINI_KEY_RESOURCE` ve tvaru `projects/ČÍSLO/locations/global/keys/ID_KLÍČE`. Identifikátor zjistíš z `gcloud services api-keys list --project ID_PROJEKTU --format='value(name,displayName)'`. Ověř, že vybraný řádek patří skutečně použitému klíči. [Google Cloud API Keys](https://docs.cloud.google.com/api-keys/docs/reference/rest/v2/projects.locations.keys/getKeyString)
3. Google identita musí mít přístup k přečtení hodnoty daného klíče a fakturačního stavu projektu. Krátkodobý uživatelský OAuth token z `gcloud auth print-access-token` ulož pouze jako serverovou tajnou hodnotu `GEMINI_VERIFICATION_TOKEN`. Ověření se po expiraci zastaví do obnovy tokenu. [Cloud Billing](https://docs.cloud.google.com/billing/docs/reference/rest/v1/projects/getBillingInfo)
4. Restartuj VibeDesk a otevři **Nástroje Pro → Poskytovatelé AI → Gemini → Test připojení**. VibeDesk ověří hodnotu klíče přes pevný endpoint Google a stav fakturace daného projektu před každým generováním. Ověřovací OAuth token používají pouze pevné endpointy Google Cloud. [Fakturace Gemini](https://ai.google.dev/gemini-api/docs/billing)

## llama.cpp

Spusť již stažený model s vhodnou licencí na stejném stroji jako VibeDesk. Následující příklad nastavuje server pouze na loopback portu a používá soukromý soubor s klíčem nejméně o 32 náhodných bajtech.

```sh
llama-server --host 127.0.0.1 --port 11435 --model model.gguf --alias local-text --ctx-size 16384 --parallel 1 --no-ui --api-key-file access.key
```

Do `.env.local` přidej `LLAMACPP_ENABLED=1`, `LLAMACPP_LOCAL_MODELS=local-text` a `LLAMACPP_API_KEY` s hodnotou lokálního klíče. Po restartu zvol **Poskytovatelé AI → LlamaCpp** a začni krátkou úlohou v **Testy modelů**. Při pomalém místním běhu uprav `DESK_LOCAL_STREAM_SECONDS` podle instalačního průvodce.
