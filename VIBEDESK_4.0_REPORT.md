# VibeDesk 4.0 · Web a Desktop

Větev `release/v4.0-universal-workspace` vychází z `e929f1c`. Web a Desktop používají stejný Next.js frontend, modely projektu, konverzace, dokumenty, Deep Work, diff a izolovaný náhled. Exportovaná záloha se dá přenést mezi platformami. [Pracovní větev](https://github.com/Krystof570/vibedesk/tree/release/v4.0-universal-workspace)

## Co bylo ověřeno

- Web má samostatnou stránku **Stáhnout VibeDesk Desktop**. Obsahuje údaje o kandidátovi, Windows x64, instalační pokyny a stav dostupnosti artefaktů. Web dál podporuje práci bez nainstalovaného Desktopu.
- Desktop má vlastní okno a místní server. Otevírá pracovní kopii složky, ukazuje dostupný Git status, umožňuje lokální editaci a export i bez cloudového připojení. Zápis do původní složky, Git commit a push zůstávají mimo tento rozsah. Ověřený scénář otevřel složku, kliknul na prvek v náhledu a znovu načetl uložený projekt po restartu.
- Desktop používá pro obnovu klíčů systémové zabezpečené úložiště přes safeStorage. Web používá oddělené šifrované cookies. Google OAuth na Webu podporuje schválené adresy, záložní heslo a samostatný místní pracovní prostor pro každý účet. OpenRouter OAuth PKCE doplňuje ruční vložení klíče.
- AI Hub rozlišuje API, účty, místní modely a externí předání. Lokální modely se vybírají z katalogu povolené služby na loopbacku. Claude Code a Codex mají detekci v systémové cestě a ruční předání. Antigravity používá ruční předání v oficiálním prostředí. Živý běh externích agentů uvnitř VibeDesku, automatické změny původní složky, placené přepínání a úplná anglická lokalizace nejsou v rozsahu kandidáta. [Stavy integrací](PROVIDER_INTEGRATIONS.md)

## Bezpečnost a rozsah provozu

- Kontrola historie vyhodnotila šest falešných nálezů ve staré ukázce Studio Pramen. Šlo o UUID projektových záznamů, u nového kódu se skutečné klíče nenašly. Sestavení odstraní generované klíče Next.js draft režimu a kontrola balíčku prověřuje obsah launcheru, serverová pravidla a přítomnost profilů či konfiguračních souborů.
- Web vynucuje FREE ONLY. Živý OpenRouter, Gemini, Groq, Anthropic, místní modely ani vzdálené služby nebylo možné ověřit bez API klíčů, schváleného Google OAuth klienta a běžících místních modelů. Simulace ověřily přesměrování, výměnu OAuth kódu, výběr modelu, stav 429 a zachování práce. Zkoušky s weby, aplikacemi a dokumenty potvrzují chování programu a náhledu při simulovaných výstupech.
- Nejsou ověřené instalátory pro macOS, Linux a ARM64. Jádro bylo spuštěno i v zabaleném Electronu na Linuxu. Podpora Windows je prioritní. Instalátor nepoužívá podpis vydavatele a aktualizace jsou ruční.
- Stávající produkční nasazení zůstalo v původním stavu. Izolované Vercel Preview není dostupné bez přístupu k projektu a hostovaným tajemstvím. Pro ověření lze použít místní produkční HTTPS průchod. [Nasazení](DEPLOYMENT_GUIDE.md)

## Ověření a předání

Google autentizaci nebo práci s AI vyzkoušej ve vlastním HTTPS Preview se schválenými účty. U OpenRouteru proveď krátké bezplatné generování a ověř odstranění klíče. Příjemce Desktopu má připravený postup instalace, ověření SHA-256, první spuštění i přenos existující zálohy. [Google OAuth](GOOGLE_LOGIN_GUIDE.md) · [Desktop](DESKTOP_BUILD_GUIDE.md) · [Česká příručka](USER_GUIDE_CS.md)
