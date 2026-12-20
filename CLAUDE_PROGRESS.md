# CLAUDE_PROGRESS • větev `claude/ui-ux-v2` (UX & RELIABILITY UPDATE)

Základ: `release/v2.0-advanced-intelligence` (`2eacc4a`), nejnovější stav Codexu. Starší větev `claude/ui-ux` (základ `63305df`) zůstala beze změny. Nic nebylo sloučeno ani přepsáno.

## Audit proti práci Codexu

Codex už do v2.0 převzal moji práci z `claude/ui-ux` (styl, aktivita AI, číslované diffy) a přidal: změnu šířky postranního a pravého panelu, režim „wide“ a celou obrazovku, snapshoty „Před AI“ a obnovu verze, retry a obnovu po neúplném streamu, koncepty, cooldown poskytovatele, GitHub import a PR po schválení. To jsem neopakoval.

## Chyběla jedna věc

- **Maximalizace samotného živého náhledu** (tlačítko „Maximalizovat náhled“, zavření tlačítkem nebo klávesou Esc; iframe se nepřemontuje, takže stav aplikace v náhledu zůstane). Esc funguje, jen když není fokus uvnitř náhledu: sandboxovaný iframe klávesy stránce nepředá, proto je tam vždy tlačítko „Zavřít maximalizaci“.
- Soubory: `app/editors.tsx`, `app/ui.css`, test `desk.spec.ts`.

## Výsledky (node v22, repozitář chce 24)

| Kontrola               | Výsledek                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| lint, typecheck, build | prošlo                                                                                                                                            |
| Vitest                 | 64/64                                                                                                                                             |
| Playwright             | nový test prošel; 3 testy (ZIP, DOCX, XLSX) padají na názvu staženého souboru v headless Chromiu, stejně jako na čisté větvi v2.0 před mou změnou |

Rozsah scénářů (dlouhé konverzace, opakované úpravy, výpadek a limity poskytovatele, reload během práce, GitHub, export) pokrývají existující testy Codexu; v tomto kole jsem je spustil, nepsal jsem je znovu.

## Konflikty a poznámky

- `app/ui.css` existuje ve větvi `claude/ui-ux` i v v2.0 pod stejným názvem (add/add konflikt při slučování); proto jsem pracoval nad v2.0.
- Soubor `app/editors.tsx` mění i Codex; moje změny jsou malé a lokální v komponentě `Code`.

---

# CLAUDE_PROGRESS • větev `claude/ui-ux`

Základ: commit `63305df` (stejný jako `release/stability` před prací Codexu).
Stav: rozpracováno, první část zadání PROFESSIONAL UI & UX UPDATE je hotová a otestovaná. Nic nebylo sloučeno do jiné větve.

## Co je hotové

| Oblast                   | Změna                                                                                                                                                                                                                      | Soubory                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Design systém            | Nová vrstva `app/ui.css` načtená po `style.css`: sdílené tokeny (stavové barvy, rádiusy, stíny, diff barvy), jednotný vzhled tlačítek a panelů, `prefers-reduced-motion`, větší dotykové plochy, skrytí přehledu při tisku | `app/ui.css`, `app/layout.tsx`                  |
| Tmavý režim              | Barvy odznaků, bloků kódu, diffu a stavů mají tmavé varianty. CodeMirror dostává motiv podle režimu (dříve byl v tmavém režimu bílý)                                                                                       | `app/ui.css`, `app/editors.tsx`, `app/page.tsx` |
| Postranní panel          | Počty položek u Projektů, Dokumentů, Tabulek, Grafů a Aplikací (skutečná data), zvýraznění aktivní položky, lepší mezery                                                                                                   | `app/page.tsx`, `app/ui.css`                    |
| Panel nástrojů dokumentu | Nástroje rozdělené oddělovači do skupin, popisky (title) u H1, H2, B, I, Odkaz, Tabulka, MD, TXT, DOCX, PDF                                                                                                                | `app/editors.tsx`                               |
| Zobrazení změn (diff)    | Čísla řádků, značky +/−, souhrn „+N −M řádků“, sbalení dlouhých nezměněných úseků (3 řádky kontextu zůstávají)                                                                                                             | `app/editors.tsx`                               |
| Přehled práce AI         | Pruh „Právě probíhá“ pod odpovědí: uplynulý čas, zvolený model, velikost streamu a seznam souborů `@@FILE` (✓ hotovo, … rozpracováno). Vše ze skutečného stavu, nic simulovaného                                           | `app/editors.tsx`, `app/page.tsx`               |
| Dlouhé konverzace        | Feed se během generování už nestrhává dolů, když uživatel čte výš. Objeví se tlačítko „Přejít na konec“. Nová zpráva posouvá jako dříve                                                                                    | `app/page.tsx`, `app/ui.css`                    |
| Přístupnost              | Popisek `aria-label` u výběru šířky náhledu                                                                                                                                                                                | `app/editors.tsx`                               |

Funkce, tlačítka, texty a struktura, na které se vážou testy, zůstaly beze změny. Nové prvky jen přidávají (počty, oddělovače, pruh, tlačítko). Popisek položek v panelu je nově v `<span>`, aby fungoval přesný výběr textu v testech.

## Výsledky testů

Všech pět kontrol z `TESTING.md` na této větvi, node v22 (repozitář žádá 24):

| Kontrola                        | Výsledek                        |
| ------------------------------- | ------------------------------- |
| `npm run lint`                  | prošlo                          |
| `npm run typecheck`             | prošlo                          |
| `npm test` (Vitest)             | 33/33 prošlo                    |
| `npm run build`                 | prošlo                          |
| `npm run test:e2e` (Playwright) | 34 prošlo, 3 selhala (viz níže) |

**3 selhávající e2e testy nejsou způsobené touto větví.** Stejné tři selhávají i na čistém `63305df` (ověřeno v oddělené kopii):
`desk.spec.ts:110` (ZIP), `pro.spec.ts:131` (DOCX), `reliability.spec.ts:125` (XLSX).
Vždy padá jen poslední kontrola názvu staženého souboru: Playwright dostane `download` místo `*.zip`, `*.docx`, `*.xlsx`. Pomocná funkce `download()` v `client.ts` nastavuje `a.download` správně, takže jde o chování tohoto headless Chrome. Doporučuji ověřit na stroji s Playwright Chromiem a Node 24. Neupravoval jsem testy ani `client.ts`.

Ruční test v prohlížeči (Chrome, Playwright): úvodní obrazovka a editor dokumentu v světlém i tmavém režimu při 1440×900, 1280×720 a 390×844, bez chyb v konzoli. Dále mockovaný stream (pruh aktivity, revize změny s diffem) a dlouhá konverzace (tlačítko „Přejít na konec“ se objeví po odscrollování nahoru, po kliknutí zmizí).

## Co není hotové ani ověřené

- Nezkoušel jsem editor tabulek, grafů a kódu s novým CodeMirror motivem v tmavém režimu očima (jen kód ověřen typově a e2e). Doporučuji projít.
- Náhled aplikace (iframe) dostal jen drobné styly, širší redesign nebyl.
- Správa projektů a historie (dialogy) mají jen sdílené styly. Struktura dialogů se nezměnila.
- Mobilní zobrazení bylo kontrolováno na úvodní obrazovce, ne všech panelech.
- Dev server (`next dev`) při startu sám přidává blok do `AGENTS.md`. Tuto změnu jsem necommitoval.

## Konflikty s ostatními větvemi

- `release/stability` (Codex, `c0733c3`): mění API, transport, testy a dokumentaci (`app/api/*`, `transport.ts`, `core.test.ts`, `*.md`). **Žádný společný soubor** s touto větví, slučování by mělo být bez konfliktů.
- `release/v1.3.2-rc`, `release/v1.4-professional`, `release/v1.5-project-engine`: tyto větve jsem neprošel. Jelikož jsem upravil `app/page.tsx` a `app/editors.tsx`, u nich konflikt možný je.
- `app/page.tsx` má ~3100 řádků a je nejpravděpodobnější místo konfliktů. Moje úpravy jsou malé a lokální (import, stav `since`, efekty posouvání, počty v panelu, vložení komponent).

## Další kroky

1. Vizuálně projít tabulky, grafy, kód a tmavý režim v nich.
2. Přepracovat dialogy Projekty a Historie (hledání, seskupení podle data).
3. Rozšířit náhled aplikace (přepínač zařízení, stav načítání).
4. Po schválení slučovat až po ověření výsledků e2e na stroji s Node 24.
