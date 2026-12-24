# Postup 4.1
Základ dcf4acf. Veřejné podklady a katalogy bez přihlašovacích údajů. Další krok je běh llama.cpp na izolovaném CPU s veřejným modelem, poté implementace včetně Codexu a schvalování, testy a ověřené vydání. Produkce se nemění.

24. 12. 2026. Běh 51457650629 ověřil šest živých volání Qwen 1,5B na CPU. D a E skončily na limitu. Katalogy, nový režim NVIDIA, ochrana Cloudflare a limity mají 122 prošlých testů. Zbývá rozhraní, integrace CLI, reprodukce výsledků, Windows a report.

Implementován ruční import s kontrolou revizí, izolovaný Codex CLI pro Desktop a lokální šablona přizpůsobení. Běh 51551791555 zkouší větší model. Následují testy UI, sestavení Windows, kontrola artefaktů a zpráva. Přihlášení k osobním účtům zatím nebylo použito.

7B (51551791555) dokončil šest ze šesti odpovědí. Oba modely vrátily nejednoznačné náhrady. Reálné výstupy prošly izolovaným náhledem a exportem DOCX. 124 automatizovaných testů a 4 nové testy v Chromiu prošly. Následuje zpřesnění úryvků, reálné přerušení chatu, dokončení kontrol Windows a příprava vydání. Šest starých nálezů Gitleaks jsou UUID fondu verzí v ukázce ze 2.1.

Kód vydání 82aae64. Původních 92/92 prohlížečových testů prošlo odděleně od čtyř nových. Běh 51554396663 ověřil cílená zpřesnění na 7B i skutečné zastavení a nové odeslání přes lokální chat. Při přehrání obou zpřesněných změn v UI prošel diff, odmítnutí, přijetí a návrat k originálu. První Windows běh 51552933385 prošel. Před publikací zkontrolovat finální soubory z běhu tagu 51554518998 a po publikaci spustit kontrolu vydané verze změnou manifestu.

Vydání v4.1.0-rc.1 z tagu 82aae64 je veřejné jako prerelease. Oba programy i SHA256SUMS.txt se po stažení přes veřejné odkazy shodují po bajtech s kontrolovaným draftem. Manifest aktualizován. Zbývá opakované spuštění stažených programů na Windows, kontrola webového manifestu a závěrečný report.

Dokončeno 24. 12. 2026. Běh 51555981540 spustil obě veřejné varianty ve Windows. Web s novým manifestem 1c868de prošel sestavením a opakovanými sedmi scénáři. [Výsledný report](VIBEDESK_4.1_REPORT.md), [návod](VIBEDESK_4.1_START.md) a [otevřené kroky](NEXT_SESSION.md). Bez změny produkce.
