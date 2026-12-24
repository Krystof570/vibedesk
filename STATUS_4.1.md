# Postup 4.1
Základ dcf4acf. Veřejné podklady a katalogy bez přihlašovacích údajů. Další krok je běh llama.cpp na izolovaném CPU s veřejným modelem, poté implementace včetně Codexu a schvalování, testy a ověřené vydání. Produkce se nemění.

24. 12. 2026. Běh 51457650629 ověřil šest živých volání Qwen 1,5B na CPU. D a E skončily na limitu. Katalogy, nový režim NVIDIA, ochrana Cloudflare a limity mají 122 prošlých testů. Zbývá rozhraní, integrace CLI, reprodukce výsledků, Windows a report.

Implementován ruční import s kontrolou revizí, izolovaný Codex CLI pro Desktop a lokální šablona přizpůsobení. Běh 51551791555 zkouší větší model. Následují testy UI, sestavení Windows, kontrola artefaktů a zpráva. Přihlášení k osobním účtům zatím nebylo použito.
