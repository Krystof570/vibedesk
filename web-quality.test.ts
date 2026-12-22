import { describe, expect, it } from "vitest";
import { designContract, designSystems, pickDesign, webGuidance } from "./web-design";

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
