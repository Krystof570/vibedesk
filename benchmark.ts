import { create, propose } from "./core";
import { parseProposal } from "./generation";
import { engine } from "./formula";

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
      "Vrať operaci file pro index.html. Vytvoř tlačítko Pozdrav, které po kliknutí ukáže Ahoj.",
  },
  {
    id: "multi",
    name: "Více souborů",
    mode: "EDIT",
    prompt:
      "Vrať @@APP se soubory index.html a script.js. HTML načte script.js a zobrazí tlačítko Start.",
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
] as const;
export type BenchmarkTask = (typeof benchmarkTasks)[number];
export function assess(task: BenchmarkTask, result: string) {
  if (task.id === "review")
    return "Text dorazil. Věcná správnost vyžaduje kontrolu.";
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
  const valid =
    task.id === "html"
      ? /<button\b/i.test(output.files["index.html"] || "") &&
        (output.files["index.html"] || "").includes("Ahoj")
      : task.id === "multi"
        ? !!output.files["script.js"] &&
          (output.files["index.html"] || "").includes("script.js")
        : task.id === "debug"
          ? output.files["script.js"] ===
            app.data.files["script.js"].replace("totla", "total")
          : task.id === "document"
            ? output.text === doc.data.text.replace("100", "250")
            : (output.sheets.List1?.[2]?.[0] || "").startsWith("=") &&
              engine(output.sheets.List1)("A3") === 9;
  return valid
    ? "Kontrola výsledku prošla."
    : "Operace je platná, kontrola výsledku selhala.";
}
