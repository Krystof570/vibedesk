# VibeDesk 4.1 pro Windows · první projekt

Pro začátek stačí instalovaná aplikace a tvůj ChatGPT. Nemusíš zadávat číslo karty ani shánět API klíč. VibeDesk umí i přímý chat s modelem běžícím na počítači. Ten vyžaduje samostatnou instalaci.

## 1. Instalace nebo aktualizace z RC4

1. V původní aplikaci otevři **Nastavení → Stáhnout zálohu**. Soubor ulož na soukromé místo, není šifrovaný. Počkej na hlášení **Uloženo lokálně**. Ukonči všechna okna VibeDesku.
2. Na [stránce vydání](https://github.com/Krystof570/vibedesk/releases/tag/v4.1.0-rc.1) stáhni soubor končící na **Setup.exe** a **SHA256SUMS.txt**. Variantu Portable použij jen tehdy, když nechceš instalaci. Při startu se rozbaluje a můžeš čekat půl minuty.
3. Ve složce se soubory otevři PowerShell. Pro instalátor zadej následující příkaz. Pro přenosnou verzi zaměň Setup za Portable.

```powershell
Get-FileHash .\VibeDesk-Desktop-4.1.0-rc.1-x64-Setup.exe -Algorithm SHA256
```

Porovnej všech 64 znaků ve sloupci Hash s odpovídajícím řádkem v SHA256SUMS.txt. Na velikosti písmen nezáleží. Při neshodě nepokračuj. Programy **nemají digitální podpis vydavatele**. Kontrolní součet pomůže odhalit poškození souboru, nevydává osvědčení o autorovi. Nevypínej ochranu Windows.

4. Spusť instalátor pod stejným účtem Windows. Zachovej dosavadní profil. V nabídce Start otevři VibeDesk. Zkontroluj, že vidíš původní projekty. Import zálohy používej jen při obnově. Pokud je obsazen místní port, ukonči konflikt a původní VibeDesk znovu spusť. Nemaž profil ani konfiguraci portu.
5. Při návratu nejprve exportuj zvlášť i novější práci, ukonči 4.1 a použij [původní RC4](https://github.com/Krystof570/vibedesk/releases/tag/v4.0.0-rc.4). Zachovej data. Pokud instalační program vyžaduje odinstalaci, ponech uživatelský profil. Původní kopii lze obnovit přes **Nastavení → Obnovit zálohu**. Obnova nahradí stav pracovního prostoru. Připojení služeb nastav zvlášť.

## 2. Nejkratší cesta s ChatGPT Plus

Otevři **Nastavení → Správa AI → Práce s externí AI**. Pokud máš zvoleno výhradně místní zpracování, přepni směrování v AI modelech teprve tehdy, když chceš podklady poslat ven.

1. Ponech cíl **Nová aplikace nebo dokument**. Do zadání napiš třeba „Vytvoř česky jednostránkový přehled zakázek. Přidej filtr, změnu stavu a možnost obnovit ukázková data. Vše musí fungovat bez sítě.“
2. Rozbal **Přesný obsah k předání**. Zkontroluj, že v něm nejsou soukromé údaje. Použij **Kopírovat zadání se soubory**, otevři odkaz **ChatGPT**, přihlas se a vlož text. Totéž jde ručně s Claude nebo Gemini, pokud máš přístup.
3. Zkopíruj jediný výsledný objekt JSON do pole **Odpověď AI ve formátu JSON**. Zvol **Zobrazit rozdíly**. Když výsledek nechceš, klikni na **Odmítnout**. Po **Přijmout** otevři náhled a funkce vyzkoušej.
4. Pro další úpravu vyber existující cíl a pouze potřebné soubory. Požaduj přesnou náhradu celého jedinečného řádku včetně značek. Pokud se stejná cena vyskytuje víckrát, krátká náhrada je nejednoznačná. Nech AI doplnit okolí. Po změně projektu vygeneruj nové zadání s aktuální revizí. Předchozí obsah vrátíš přes **Zpět** nebo **Verze**.

## 3. Přímé předání do Codexu z Desktopu

Vyžaduje aktuální oficiální nativní Codex CLI pro Windows v systémové cestě. Postupuj podle [návodu OpenAI](https://developers.openai.com/codex/cli/). V novém PowerShellu ověř `Get-Command codex.exe`, spusť `codex login` a zvol **Sign in with ChatGPT**. Příkaz `codex login status` má potvrdit ChatGPT. Samotný soubor codex.cmd nebo instalace ve WSL pro tento most nestačí. Nepoužívej API klíč. Zkontroluj limity plánu, vypni automatické dobíjení a nepoužívej dokoupené kredity.

Po restartu VibeDesku otevři stejnou sekci jako v kroku 2. Zvol **Ověřit Codex a přihlášení**, zkontroluj obsah, klikni na **Předat do Codexu** a potvrď jen důvěryhodnou cestu k programu. VibeDesk předá vybraný text a čeká na návrh. Úloha jde zastavit. Výsledek stále vyžaduje kontrolu. Pokud CLI, přihlášení nebo kvóta nevyhoví, použij ruční předání. VibeDesk neumí ověřit zůstatek placených kreditů Codexu.

## 4. Přímý chat bez cloudového API

Nejjednodušší je používat už spuštěný **místní** model v [LM Studio](https://lmstudio.ai/) na portu 1234 nebo [Ollama](https://ollama.com/) na portu 11434. Ponech server na 127.0.0.1. Vypni cloudové směrování. V Desktopu otevři **Nastavení → Správa AI → Lokální AI**, vyhledej příslušnou službu, vyber model a potvrď jeho místní běh. Tyto dvě služby byly testovány se simulovaným API.

### Ověřená kombinace llama.cpp a Qwen 7B

Tuto kombinaci jsme ověřili na Linuxu přes místní server VibeDesku. Následující postup používá stejné váhy s Windows verzí serveru. Počítej s několika GB stahování a volné paměti. Model není součástí VibeDesku. Náklady na internet a elektřinu závisí na tvém počítači.

1. Stáhni [llama.cpp b13673 pro Windows x64 CPU](https://github.com/ggml-org/llama.cpp/releases/download/b13673/llama-b13673-bin-win-cpu-x64.zip) z [vydání projektu](https://github.com/ggml-org/llama.cpp/releases/tag/b13673). Hash SHA-256 archivu je `d2b25cc392a71b00b884659dc0adad968264ee3a4d8c6d7b343299973ea8d7a1`.
2. Stáhni do stejné složky [první část vah](https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF/resolve/13fb94bfda8c8cf22497dc57b78f391a9acb426a/qwen2.5-coder-7b-instruct-q4_k_m-00001-of-00002.gguf) a [druhou část](https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF/resolve/13fb94bfda8c8cf22497dc57b78f391a9acb426a/qwen2.5-coder-7b-instruct-q4_k_m-00002-of-00002.gguf). Zachovej názvy. Zkontroluj SHA-256 pomocí `Get-FileHash .\*.gguf`. První část má `89f120544682078148c5a86117de9af3a65c339111262f2d3ff01d80d48b14be` a druhá `0183b3c850cfa96c31082c3af0123115300d3f62798c4448fa8f57bd0eac05e0`.
3. Rozbal ověřený ZIP a oba soubory GGUF přesuň vedle llama-server.exe. V této složce otevři PowerShell a spusť server. Druhá část se načte automaticky.

```powershell
.\llama-server.exe --model .\qwen2.5-coder-7b-instruct-q4_k_m-00001-of-00002.gguf --alias qwen-coder-local --host 127.0.0.1 --port 11435 --ctx-size 8192 --parallel 1 --threads 4 --seed 41 --temp 0.2 --no-webui
```

4. Nech okno běžet. Po načtení vah v Desktopu zvol **Nastavení → Správa AI → Vyhledat LlamaCpp → qwen-coder-local → Použít lokální AI**. Ověř **Pouze místní AI**. V režimu **Dotaz** zadej „Odpověz jediným slovem JAVOR.“ Odeslání potvrď pro LlamaCpp. Odpověď ověř i po obnovení aplikace. Delší výstup na CPU může trvat několik minut. Při nedostatku paměti použij menší lokální model. Pro zastavení serveru použij v jeho okně Ctrl+C.

## 5. Když chceš změnit samotný VibeDesk

V **Nastavení → Přizpůsobení pomocí AI** napiš požadavek a zvol **Vygenerovat zadání pro AI**. Přečti si prompt, můžeš jej přepsat, zkopírovat nebo uložit jako Markdown či text. Postup pro vlastní kopii zdrojového kódu na GitHubu najdeš pod zadáním. Do externí služby nevkládej zálohu, hesla ani klíče.
