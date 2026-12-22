import { describe, expect, it } from "vitest";
import { designContract, designSystems, pickDesign, webGuidance } from "./web-design";
import { contrast, webAudit } from "./web-audit";

const ask = (task: string, context = "") => [
  { content: context + "\nPožadavek: " + task + "\n" },
];

describe("webové instrukce", () => {
  it("přidá systém jen k tvorbě webu", () => {
    const web = webGuidance(ask("Vytvoř vícestránkový web zubní kliniky"), "BUILD");
    expect(web).toContain("Výchozí designový systém");
    expect(web).toContain("Více stránek");
    expect(web.length).toBeLessThan(3200);
    expect(webGuidance(ask("Napiš e-mail dodavateli"), "BUILD")).toBe("");
    expect(webGuidance(ask("Proč se web nenačítá?"), "BUILD")).toBe("");
    expect(webGuidance(ask("Vytvoř web se soubory index.html a styles.css"), "BUILD")).toContain("Výchozí designový systém");
    expect(webGuidance(ask("Vytvoř web"), "ASK")).toBe("");
  });
  it("při úpravě zachová identitu, redesign ji dovolí", () => {
    const context = '{"path":"index.html","text":"<!doctype html>"}';
    expect(webGuidance(ask("Přidej telefon do patičky", context), "EDIT")).toContain("Zachovej stávající");
    expect(webGuidance(ask("Přidej telefon", context), "EDIT", "edit-files")).toContain("Zachovej stávající");
    expect(webGuidance(ask("Změň barvy webu", context), "EDIT")).not.toContain("Zachovej stávající");
  });
  it("vybírá podle oboru a stabilně", () => {
    expect(designSystems.care).toContain(pickDesign("web stomatologie"));
    expect(pickDesign("e-shop s čajem").id).toBe("vyloha");
    expect(pickDesign("web kliniky")).toBe(pickDesign("web kliniky"));
  });
  it("předá tokeny, třídy a hlavičku dalším dávkám", () => {
    const contract = designContract({
      "styles.css": ":root{--accent:#0b6b68}.btn{color:red}.site-nav a{margin:0.5rem}",
      "index.html": '<header><nav class="site-nav"><a href="kontakt.html">Kontakt</a></nav></header>',
    });
    expect(contract).toContain("--accent:#0b6b68");
    expect(contract).toContain("btn site-nav");
    expect(contract).toContain("kontakt.html");
    expect(designContract({ "app.js": "1" })).toBe("");
  });
});

const page = (title: string, body: string) =>
  '<!doctype html><html lang="cs"><head><meta name="viewport" content="width=device-width"><meta name="description" content="x"><title>' +
  title + '</title><link rel="stylesheet" href="styles.css"></head><body><h1>x</h1>' + body + "</body></html>";

describe("statická kontrola webu", () => {
  it("nechá v pořádku funkční web", () => {
    expect(
      webAudit({
        "index.html": page("A", '<a href="kontakt.html#mapa">Mapa</a><button id="menu">Menu</button>'),
        "kontakt.html": page("B", '<p id="mapa">x</p><form><button>Odeslat</button></form>'),
        "styles.css": ":root{--ink:#111;--bg:#fff}",
      }),
    ).toEqual([]);
    expect(webAudit({ "app.js": "alert(1)" })).toEqual([]);
  });
  it("najde rozbité odkazy, tlačítka, falešné potvrzení, kontrast a překlady", () => {
    const report = webAudit({
      "index.html": page("A", '<a href="#">x</a><a href="#nic">y</a><button>?</button><img src="https://a.cz/a.jpg"><p data-i18n="hero">x</p>'),
      "b.html": page("A", "").replace("styles.css", "jine.css"),
      "styles.css": ":root{--muted:#bbbbbb;--bg:#ffffff}",
      "app.js": 'const t={cs:{hero:"a"},\nen:{}};alert("Rezervace byla odeslána")',
    })
      .map((finding) => finding.detail)
      .join("\n");
    for (const part of ["nikam nevede", "chybějící kotvu", "bez obsluhy", "bez alt", "Externí obrázek", "Stejný titulek", "stejné styly", "alert", "nemá backend", "kontrast", "překlady klíčů: hero"])
      expect(report).toContain(part);
  });
  it("výchozí designové systémy splňují kontrast", () => {
    for (const { id, tokens } of Object.values(designSystems).flat())
      for (const [ink, back] of [["--ink", "--bg"], ["--muted", "--bg"], ["--ink", "--surface"], ["--muted", "--surface"], ["--accent-ink", "--accent"], ["--accent", "--bg"]])
        expect(contrast(tokens[ink], tokens[back]), id + " " + ink + "/" + back).toBeGreaterThanOrEqual(4.5);
  });
});

it("najde nepřeloženou navigaci u data-lang", () => {
  const report = webAudit({
    "index.html": '<nav><a href="index.html">Úvod</a></nav><h1 data-lang-cs="Ahoj" data-lang-en="Hi">Ahoj</h1>',
  });
  expect(report.map((finding) => finding.detail)).toEqual(["Texty bez překladu (1): Úvod"]);
});
