# Práce na VibeDesku

- Používej Node 24 a npm ci. UI a dokumentace jsou v češtině.
- Zachovej strict TypeScript, lokální režim bez klíčů a výchozí FREE ONLY. Nikdy nečti serverová tajemství z klientského komponentu.
- Nové operace validuj v core.ts. Každá změna potřebuje revizi, diff, potvrzení a možnost návratu. Nikdy nespouštěj obsah projektu na serveru.
- Změny schématu vyžadují test migrace i obnovy. Pro externí účty používej v CI mocky.
- Před předáním spusť všech pět kontrol z TESTING.md. Do DEVELOPMENT_STATUS.md zapiš skutečné výsledky, omezení a následující krok. Vytvářej tematické commity. Neposílej změny přímo do hlavní větve.

## Zásady pro verzi Pro

- Pro změny režimů a dat projektu projdi studio.ts, core.ts a app/page.tsx. Rozšiř kompatibilitu starších záloh pomocí výchozích hodnot a otestuj i poškozené reference.
- Endpointy a klíče načítej na serveru v providers.ts nebo services.ts. Nevyžaduj tajemství v klientovi ani v testech. Neznámá cena nikdy neznamená nulovou.
- Při úpravě streamu testuj i události po odeslání HTTP hlaviček, chybějící DONE, zastavení a obnovu. Nikdy neopravuj nesedící id nebo revizi přepsáním cíle.
- Před uvolněním zopakuj pro.spec.ts včetně Business Workspace a změny režimu DEBUG. Kontroluj odděleně živé služby, přehrané výstupy a simulace. Uprav NEXT_SESSION.md, NIGHTLY_REPORT.md a stav testů.

## Zásady pro 1.3

- Pro běh agenta drž souhlas konkrétního projektu, úkolu a poskytovatele v paměti běžící karty. Ukládej potvrzené kroky, revize, limity a podklady. Externí zápisy jdou přes stávající schvalovací panel.
- Kompilační worker smí číst jen přidělený zdrojový objekt. Spouštění výsledku patří do rámce bez allow-same-origin. Nové externí importy podrob samostatnému posouzení.
- Kandidát 1.4 navazuje na `release/v1.3.2-rc` ve větvi `release/v1.4-professional`. UI a UX má samostatnou větev `claude/ui-ux`. Nedávej do commitu ani archivu `.env.local` nebo profil uživatele. Stav ověření uváděj v DEVELOPMENT_STATUS.md.
- Úložiště náhledu drž oddělené podle aplikace a projektu a omez velikost. Předávej jen hodnoty daného náhledu přes kontrolovanou zprávu. Zachovej `sandbox="allow-scripts"` a prověř izolaci při každé změně náhledu.

## Zásady pro 1.5

- Projektový plán rozšiřuj ve stávající frontě Agent Studio. Drž zvlášť souhlas s poskytovatelem, rozpracované soubory a schválenou aplikaci. Úplná dávka musí obsahovat přesně plánované cesty, každá změna existujícího zdroje potřebuje revizi.
- Funkční testy vykonávej v neprůhledném rámci s dočasnými daty konkrétního testu. Výsledek používej k diagnostice. Zachovej ruční potvrzení externích zápisů.
- Zdroj kandidáta patří do větve `release/v1.5-project-engine`. Pro výsledky a reprodukci používej `VIBEDESK_1.5_REPORT.md` a `TESTING.md`.
