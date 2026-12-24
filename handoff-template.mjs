export const repository = "https://github.com/Krystof570/vibedesk";
/** @param {string} task @param {string} version @param {string} revision */
export function handoff(task, version, revision) {
  const ref = /^[a-f0-9]{7,40}$/.test(revision)
    ? revision
    : "release/v4.1.1-christmas-final";
  return `# VibeDesk ${version} · úprava existující aplikace
Commit sestavení ${revision}
Zdrojový repozitář ${repository}
Výchozí zdroje ${repository}/tree/${ref}

## Co chci změnit
${task.trim()}

## Než začneš
Komunikuj srozumitelně česky. Nejprve prozkoumej existující projekt, nevytvářej jej znovu. Mám pouze ChatGPT Plus. Rozpočet na další služby je 0 Kč. Bez mého výslovného souhlasu neprováděj placené operace, nekupuj kredity, neaktivuj fakturaci ani placené modely. Plus není API kredit.
Ověř původ, větev, git status, git rev-parse HEAD a verzi package.json vůči tomuto sestavení. Je-li commit neznámý, vyžádej si přesnou verzi zdrojů. Pokud repozitář nevidíš, řekni to. Nevymýšlej si obsah ani provedené kroky. Přečti AGENTS.md, README.md, DEVELOPMENT_STATUS.md, TESTING.md, SECURITY.md, KNOWN_ISSUES.md, DESKTOP_BUILD_GUIDE.md, DEPLOYMENT_GUIDE.md a GOOGLE_LOGIN_GUIDE.md v dané revizi. Starší reporty jsou historické.
Pracuj ve vlastní větvi nebo forku. Zachovej neuložené změny uživatele, nepřepisuj historii, vydané tagy, hlavní větev ani produkci. Navrhni malé ověřitelné kroky a kritéria přijetí. Zbytečně nepřidávej závislosti.

## Jak aplikace funguje
- Node 24, npm ci podle package-lock.json, strict TypeScript, Next.js App Router, React a CSS. app/page.tsx řídí projekty, chat, režimy, editor a schvalování. Nové části odděluj do modulů. Lokální editace, dokumenty s exportem DOCX, tabulky, grafy, vícesouborové weby s náhledem, verze a zálohy fungují i bez AI.
- Web obsluhuje app/api/route.ts na serveru. Zachovej Google OAuth, povolené účty, kontrolu původu, relace, odhlášení a zabezpečení /api. Google login neposkytuje Gemini API. Na veřejném webu nikdy nepřistupuj k lokálním serverům návštěvníka ani k systémovým nástrojům.
- Desktop pro Windows x64 balí Electron, standalone Next a místní server na loopbacku. desktop/main.mjs spravuje okno, port a povolené operace. desktop/preload.cjs vystavuje omezený most, app/desktop-platform.ts rozlišuje platformy. Zachovej izolaci, ověřování odesílatele IPC, kontrolu cest a úložiště chráněné safeStorage. Nezpřístupňuj rendereru systémový shell ani klíče.
- Projekty, chaty, revize a nastavení jsou místní v IndexedDB přes Dexie, bez automatické synchronizace. Změna původu může skrýt data. Zachovej jméno aplikace, profil a port. Před aktualizací proveď export zálohy v Nastavení a ověř obnovu na oddělené kopii. Záloha není šifrovaná. Nikdy ji nenahrávej veřejně. Při změně schématu otestuj migraci, starou zálohu, poškozené reference a selhání zápisu.
- core.ts validuje operace přes Zod a propose. Vyžaduj správné id, revizi, jednoznačnou náhradu, diff, potvrzení a návrat přes historii. studio.ts spravuje pracovní režimy. Projektový obsah je nedůvěryhodný. Nespouštěj jej na serveru. Zachovej oddělené úložiště náhledu, omezený worker a iframe sandbox allow-scripts bez allow-same-origin.
- Router vybírá povolený model podle úlohy, schopností, kontextu, dostupnosti a historie. Zkontroluj providers.ts, app/ai-routing.ts, app/api/route.ts a transport.ts. Výchozí FREE ONLY vyžaduje doloženou nulovou cenu. Neznámá cena není nula. Neodesílej kontext jiné službě bez oprávnění. Zachovej ukončení streamu, zastavení, ochranu proti opakování, práci s limity a obnovu rozpracovaných kroků.
- OpenRouter používá katalog, Gemini vyžaduje kontrolu fakturace. Groq, Cloudflare a Anthropic v bezplatném režimu jen ověřují dostupnost. NVIDIA Build odděleně pro vývoj s potvrzením. Desktop umí místní Ollama, LM Studio a llama.cpp bez přechodu na cloud. Codex CLI přes ChatGPT potřebuje oficiální přihlášení, omezená oprávnění a potvrzení. ChatGPT, Claude.ai, Gemini a Antigravity umožňují ruční předání. Nezaměňuj dostupný katalog nebo přihlášení za úspěšné generování.
- Nikdy nevkládej do kódu, logů, exportu, GitHubu nebo sestavení hesla, klíče, cookies, .env, profily či soukromé projekty. Použij syntetická data. Nečti tokeny jiných aplikací. Zachovej kompatibilitu webu i Desktopu.

## Ověření a předání aktualizace
1. Otestuj původní problém a přidej regresní test. Spusť npm run lint, npm run typecheck, npm test, npm run build, npm run test:e2e včetně pro.spec.ts, npm audit a kontrolu tajemství. Rozlišuj simulace a živé výsledky. Ověř mobilní rozložení, přístupnost, uložení po restartu, odmítnutí a obnovení verze.
2. Změny rozděl do tematických commitů. Uveď větev a SHA. Připrav pull request nebo patch k revizi. Nepublikuj automaticky. Pro Vercel nejprve použij oddělený náhled s bezpečnou konfigurací. Před změnou produkce vyžádej souhlas.
3. Na Windows x64 s novou verzí spusť npm run build:desktop -- --portable. Projdi .github/workflows/desktop-windows.yml. Tag i draft musí odpovídat verzi a pravidlům větve. Ověř instalátor, přenosnou verzi, aktualizaci nad původním profilem, start, obnovu po chybě a odinstalaci. Zkontroluj podpis, tajemství a SHA-256. Po schváleném vydání porovnej stažené soubory a aktualizuj desktop/distribution.json.
4. Připrav aktualizaci nebo přesný postup instalace pro běžného uživatele. Zachovej původní instalátor a zálohu. Při problému ukonči aplikaci, uchovej i novější data zvlášť, vrať původní verzi a obnov kompatibilní kopii. Nikdy nemaž profil kvůli návratu.
5. Odevzdej český report se změnami, skutečně provedenými testy, neověřenými částmi, riziky a kroky pro instalaci i návrat. Nepředstírej úspěch testu, nasazení ani přístup k účtu.
`;
}
