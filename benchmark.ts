import { create, propose } from "./core";
import { parseProposal } from "./generation";
import { engine } from "./formula";
import type { PreviewCheck } from "./preview-test";

const doc = { ...create("Dokumenty", "Plán"), id: "benchmark-doc" };
doc.data.text = "# Záměr\nPraha.\n\n# Rozpočet\n100 Kč.";
const app = { ...create("Aplikace", "Výpočet"), id: "benchmark-code" };
app.data.files = {
  "script.js":
    "const total = [1, 2].reduce((a,b) => a + b);\nconsole.log(totla);",
};
const context = (source: typeof doc, path?: string) =>
  JSON.stringify({
    id: source.id,
    rev: source.rev,
    path,
    text: path ? source.data.files[path] : source.data.text,
  });
export const benchmarkTasks = [
  {
    id: "html",
    name: "HTML",
    mode: "EDIT",
    prompt:
      "Vrať operaci file pro index.html. Kliknutí na tlačítko #start Pozdrav změní text #output z Čeká na Ahoj.",
  },
  {
    id: "multi",
    name: "Více souborů",
    mode: "EDIT",
    prompt:
      "Vrať @@APP se soubory index.html a script.js. HTML načte script.js. Kliknutí na tlačítko #start změní text #output z Čeká na Hotovo. Interakci proveď v script.js.",
  },
  {
    id: "debug",
    name: "Oprava JavaScriptu",
    mode: "DEBUG",
    prompt:
      context(app, "script.js") +
      "\nOprav chybný název proměnné totla jedinou replace operací.",
  },
  {
    id: "document",
    name: "Jedna kapitola",
    mode: "EDIT",
    prompt:
      context(doc) +
      "\nUprav pouze text 100 Kč. na 250 Kč. Vrať jednu replace operaci.",
  },
  {
    id: "sheet",
    name: "Tabulka se vzorcem",
    mode: "EDIT",
    prompt:
      "Vrať cells pro novou tabulku. A1=2, A2=7, A3 je funkční SUM(A1:A2).",
  },
  {
    id: "review",
    name: "Analýza kódu",
    mode: "REVIEW",
    prompt:
      "Vysvětli chování této funkce pro prázdné pole i [1,2]. function total(items){ return items.reduce((sum,n)=>sum+n,0); }",
  },
  {
    id: "czech",
    name: "Přesné české zadání",
    mode: "ASK",
    prompt: "Balík obsahuje sedm modrých, tři červené a jednu zelenou knihu. Zelenou odlož a polovinu zbývajících daruj. Odpověz jediným českým slovem označujícím počet knih, které zůstanou v balíku.",
  },
  {
    id: "conversation",
    name: "Česká konverzace",
    mode: "ASK",
    prompt: "Klient chce oznámit zpoždění webu. Zeptej se slušně na dvě chybějící informace a navrhni jednu krátkou českou zprávu, která neslibuje neznámý termín.",
  },
  {
    id: "web",
    name: "Návrh vícestránkového webu",
    mode: "PLAN",
    prompt: "Česky navrhni vizuální a informační strukturu fiktivního kulturního domu. Popiš tři stránky, mobilní menu, hierarchii textu, kontrast a ověření navigace. Vynech generické propagační fráze a nevymýšlej skutečné údaje.",
  },
  {
    id: "analysis",
    name: "Porozumění dokumentu",
    mode: "ASK",
    prompt: 'Text: O předání se hlasovalo v září. Rozpočet byl 5 400 Kč, revize stanovila nový rozpočet 4 800 Kč. Pilot započal v srpnu. Vrať pouze JSON se dvěma klíči rozpocet (aktuální částka jako číslo) a pilot (počáteční měsíc v prvním pádu), bez Markdownu.',
  },
  {
    id: "vision",
    name: "Vizuální rozpoznání",
    mode: "ASK",
    prompt: "Na snímku jsou dvě skupiny stejně velkých čtverců. Urči skupinu s větším počtem čtverců. Odpověz jedním slovem vlevo nebo vpravo.",
  },
] as const;
export type BenchmarkTask = (typeof benchmarkTasks)[number];

type Assessment = {
  outcome: "passed" | "failed" | "manual";
  text: string;
  runtime?: { files: Record<string, string>; tests: PreviewCheck[] };
};

const outcome = (valid: boolean): Assessment => ({
  outcome: valid ? "passed" : "failed",
  text: valid ? "Předem stanovená kontrola prošla." : "Předem stanovená kontrola selhala.",
});

export function assess(task: BenchmarkTask, result: string): Assessment {
  if (["review", "conversation", "web"].includes(task.id))
    return { outcome: "manual", text: "Výstup vyžaduje lidské posouzení." };
  if (task.id === "czech" || task.id === "vision") {
    const expected = task.id === "czech" ? "pět" : "vpravo";
    return outcome(result.trim().toLocaleLowerCase("cs").replace(/\.$/, "") === expected);
  }
  if (task.id === "analysis") {
    const data = JSON.parse(result.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, "$1"));
    return outcome(data?.rozpocet === 4800 && data?.pilot === "srpen" && Object.keys(data).length === 2);
  }
  const contextList =
    task.id === "debug"
      ? [context(app, "script.js")]
      : task.id === "document"
        ? [context(doc)]
        : [];
  const original =
    task.id === "debug" ? [app] : task.id === "document" ? [doc] : [];
  const op = parseProposal(result, original, contextList);
  if (!op) throw Error("Chybí strukturovaná operace.");
  const output = propose(op, original).data;
  if (task.id === "html" || task.id === "multi") {
    if (!output.files["index.html"] || (task.id === "multi" && !output.files["script.js"])) return outcome(false);
    const check = { selector: "#output", fill: "", value: "", visible: false, restart: false };
    return {
      outcome: "manual",
      text: "Čeká na funkční kontrolu v izolovaném náhledu.",
      runtime: { files: output.files, tests: [
        { ...check, name: "Výchozí stav", expected: "Čeká", click: "" },
        { ...check, name: "Změna po kliknutí", expected: task.id === "html" ? "Ahoj" : "Hotovo", click: "#start" },
      ] },
    };
  }
  const valid = task.id === "debug"
          ? output.files["script.js"] ===
            app.data.files["script.js"].replace("totla", "total")
          : task.id === "document"
            ? output.text === doc.data.text.replace("100", "250")
            : (output.sheets.List1?.[2]?.[0] || "").startsWith("=") &&
              engine(output.sheets.List1)("A3") === 9;
  return outcome(valid);
}
