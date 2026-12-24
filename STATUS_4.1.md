# Postup 4.1
Základ dcf4acf. Veřejné podklady a katalogy bez přihlašovacích údajů. Další krok je běh llama.cpp na izolovaném CPU s veřejným modelem, poté implementace včetně Codexu a schvalování, testy a ověřené vydání. Produkce se nemění.

24. 12. 2026. Běh 51457650629 ověřil šest živých volání Qwen 1,5B na CPU. D a E skončily na limitu. Katalogy, nový režim NVIDIA, ochrana Cloudflare a limity mají 122 prošlých testů. Zbývá rozhraní, integrace CLI, reprodukce výsledků, Windows a report.

Implementován ruční import s kontrolou revizí, izolovaný Codex CLI pro Desktop a lokální šablona přizpůsobení. Běh 51551791555 zkouší větší model. Následují testy UI, sestavení Windows, kontrola artefaktů a zpráva. Přihlášení k osobním účtům zatím nebylo použito.

7B (51551791555) dokončil šest ze šesti odpovědí. Oba modely vrátily nejednoznačné náhrady. Reálné výstupy prošly izolovaným náhledem a exportem DOCX. 124 automatizovaných testů a 4 nové testy v Chromiu prošly. Následuje zpřesnění úryvků, reálné přerušení chatu, dokončení kontrol Windows a příprava vydání. Šest starých nálezů Gitleaks jsou UUID fondu verzí v ukázce ze 2.1.
