# Kvalita generovaných webů

Větev `claude/professional-web-generation`, základ `release/v2.1-complete-integration` (d2ab107).

## Změny

- `web-design.ts`: webová pravidla a designové systémy podle oboru (systémová písma, tokeny, kompozice). Připojují se jen k tvorbě a úpravě webu. Úpravy zachovávají stávající identitu.
- Další dávky vícestránkového webu dostávají `:root`, třídy, hlavičku a patičku z hotových souborů.
- `web-audit.ts`: nálezy v panelu **Problémy** s předponou „Web:“ (odkazy, kotvy, tlačítka, metadata, styly, externí zdroje, kontrast, překlady, falešná potvrzení). Nic neblokují; opravu spouští uživatel.
- „Zkontrolovat rozložení“ nově hlásí nenačtené obrázky, mrtvé kotvy a malé dotykové cíle.
- `checks/web-quality.mjs` a `checks/web-generate.mjs`.
- Zásahy do sdíleného kódu: pár řádků v `app/api/route.ts`, `project-plan.ts`, `app/editors.tsx`, `app/preview-frame.tsx`. Router ani orchestrátor se neměnily.

## Ověření

- Prostředí: Node 22 (projekt chce Node 24).
- Typecheck, lint, build: prošly. Jednotkové testy: 78/78 (dříve 70/70).
- Playwright: 60 prošlo, 3 selhaly, stejně jako před změnami (desk.spec.ts:135, pro.spec.ts:132, reliability.spec.ts:126; názvy stahovaných souborů).
- Pravidla dorazí k modelu přes skutečný server (simulovaný lokální model).
- Uložený web Studio Pramen (dřívější skutečný výstup modelu): kontrola našla chybějící meta description a nepřeloženou navigaci.

## Neověřeno

**Žádný web nebyl vygenerován živým modelem.** Poskytovatelé nebyli dostupní, takže zlepšení kvality není doložené a porovnání před/po chybí.

## Porovnání před a po

```sh
node --env-file=.env.local checks/web-generate.mjs <model:free> clinic
```

Scénáře: `clinic`, `luxury`, `dashboard`, `product`. Výstupy a snímky jsou v `test-results/web-generate/`. Volá model přímo se základní instrukcí aplikace, ne přes plánovač po dávkách.

## Omezení

- Kontroly jsou heuristické; mohou něco přehlédnout nebo hlásit zbytečně.
- Náhled nemá síť: bez webfontů a externích fotografií. Fotky je potřeba přiložit.
- Designových systémů je 8; na úroveň ručně navrženého webu samy o sobě nestačí.
