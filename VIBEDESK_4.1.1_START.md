# První projekt ve VibeDesku s ChatGPT Plus

## Instalace

1. V původním VibeDesku v **Nastavení** zvol **Stáhnout zálohu**. Ulož ji soukromě a ukonči aplikaci.
2. Stáhni **Setup.exe** pro Windows x64. V PowerShellu spusť `Get-FileHash .\VibeDesk-Desktop-4.1.1-rc.1-x64-Setup.exe` a porovnej výsledek se souborem SHA256SUMS.txt. Instalátor nemá podpis vydavatele. Při neshodě kontrolního součtu ho nespouštěj. [Vydání a soubory](https://github.com/Krystof570/vibedesk/releases/tag/v4.1.1-rc.1)
3. Instaluj pod stejným účtem Windows a po otevření zkontroluj původní projekty.

## První odpověď

1. Při prvním spuštění zvol **Mám ChatGPT Plus**. Kdykoli se sem vrátíš přes **Nastavení → ChatGPT Plus**.
2. Pokud Codex ještě nemáš, spusť v PowerShellu `winget install --id OpenAI.Codex -e`. Pokud už používáš Node.js, můžeš použít `npm install -g @openai/codex`. VibeDesk znovu otevři. [Oficiální návod k instalaci](https://developers.openai.com/codex/cli/)
3. V novém PowerShellu spusť `codex login` a vyber **Sign in with ChatGPT**. V prohlížeči se přihlas ke svému účtu Plus. Zkontroluj dostupnou kvótu a vypni automatické dobíjení. [Přihlášení a limity](https://developers.openai.com/codex/auth/)
4. Ve VibeDesku klikni na **Ověřit instalaci a přihlášení** a potom na **Odeslat živý test**. Potvrď spuštění. Úspěšnou odpověď poznáš podle slova **JAVOR**. Test čerpá kvótu účtu a neposílá soubory projektu.
5. Zvol **Začít pracovat**. Pro první pokus napiš „Vytvoř krátký zápis se třemi úkoly na příští týden.“ V Práci s externí AI ověř přihlášení a zvol **Předat do Codexu**. Po dokončení otevři **Zobrazit rozdíly** a vyber **Přijmout** nebo **Odmítnout**.

Pokud Codex chybí, přihlášení se nedaří nebo dojde kvóta, zvol **Předat zadání do ChatGPT ručně**. Zkopíruj zobrazené zadání a vlož ho do svého ChatGPT. Výsledný JSON vlož do VibeDesku a zkontroluj rozdíly. Pokud odesílání blokuje režim **Local**, změň směrování v AI modelech teprve po kontrole, že skutečně chceš předat vybrané podklady mimo počítač.

Při úpravě projektu vyber konkrétní aplikaci a jen potřebné soubory. Návrh výběru můžeš změnit před odesláním. Pokud se úloha přeruší, můžeš zadání uložit do rozepsaného chatu. Změny lze vrátit pomocí **Zpět** nebo **Verze**.

## Další možnosti

- Pro první projekt s místním modelem použij ověřené váhy a nastavení llama.cpp. [Předchozí návod pro model](VIBEDESK_4.1_START.md#4-přímý-chat-bez-cloudového-api)
- Pokud chceš upravit samotný VibeDesk, otevři **Nastavení → Přizpůsobení pomocí AI** a vyzkoušej některý z příkladů. Zadání lze vytvořit a uložit offline.
- Při návratu ke starší verzi nejdřív exportuj novou práci zvlášť. Ponech uživatelský profil. Původní zálohu obnov jen v případě potřeby. [Předchozí vydání 4.1 RC1](https://github.com/Krystof570/vibedesk/releases/tag/v4.1.0-rc.1)
