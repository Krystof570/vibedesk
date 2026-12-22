import { expect, test } from "vitest";
import { create } from "./core";
import { anchorPatch } from "./anchor";
import { contextualChange, focusedContext } from "./agent";
import { subtasks } from "./understanding";
import { parseProposal } from "./generation";

const app = () => {
  const item = create("Aplikace", "Web");
  item.data.files = {
    "index.html": "<main>\n  <h1>Ahoj</h1>\n  <p>Cena 500 Kč</p>\n</main>\n",
  };
  return item;
};
const ref = (item: ReturnType<typeof app>, path = "index.html") =>
  JSON.stringify({
    id: item.id,
    rev: item.rev,
    path,
    text: item.data.files[path],
  });

test("a patch with different indentation is anchored to the only matching source", () => {
  const item = app();
  const op = parseProposal(
    "Tady je úprava:\n```json\n" +
      JSON.stringify({
        type: "replace",
        id: item.id,
        rev: item.rev,
        path: "index.html",
        before: "    <h1>Ahoj</h1>\r\n    <p>Cena 500 Kč</p>",
        value: "    <h1>Ahoj</h1>\n  <p>Cena 800 Kč</p>",
      }) +
      "\n```\nHotovo.",
    [item],
    [ref(item)],
  );
  expect(op?.before).toBe("<h1>Ahoj</h1>\n  <p>Cena 500 Kč</p>");
  expect(op?.value).toBe("<h1>Ahoj</h1>\n  <p>Cena 800 Kč</p>");
});

test("anchoring never guesses between two places or changes different text", () => {
  expect(anchorPatch("<p>Stejný</p>\n<p>Stejný</p>", " <p>Stejný</p> ", "x"))
    .toBeUndefined();
  expect(anchorPatch("<p>Cena 500</p>", "  <p>Cena 600</p>", "x"))
    .toBeUndefined();
});

test("a compound Czech request is split into tasks without splitting a list of nouns", () => {
  expect(
    subtasks("Sjednoť barvy a písmo a oprav potvrzení formuláře. Ať je zelené."),
  ).toEqual([
    "Sjednoť barvy a písmo",
    "oprav potvrzení formuláře. Ať je zelené.",
  ]);
  expect(contextualChange("Zprovozni přepínač jazyka")).toBe(true);
  expect(contextualChange("Jak funguje přepínač jazyka?")).toBe(false);
});

test("form and language requests receive the page, script and style that cooperate", () => {
  const item = create("Aplikace", "Web");
  const filler = "<!-- výplň -->\n".repeat(400);
  item.data.files = {
    "index.html": "<h1>Úvod</h1>\n" + filler,
    "a.html": "<h1>O nás</h1>\n" + filler,
    "kontakt.html":
      '<title>Kontakt</title><link rel="stylesheet" href="s.css">\n' +
      filler +
      '<form id="f"></form>\n<p class="ok hidden">Díky</p>\n<script src="app.js"></script>',
    "app.js":
      "// menu\n".repeat(500) +
      'document.getElementById("f").addEventListener("submit", done);\nconst lang = "cs";\n',
    "s.css": "p { margin: 0 }\n".repeat(400) + ".hidden { display: none }\n",
  };
  const context = focusedContext(item, "Oprav potvrzení formuláře").map((v) =>
    JSON.parse(v),
  );
  const text = (path: string) =>
    context
      .filter((entry) => entry.path === path)
      .map((entry) => entry.text)
      .join("");
  expect(text("kontakt.html")).toContain('<form id="f">');
  expect(text("app.js")).toContain('"submit"');
  expect(text("s.css")).toContain(".hidden");
  expect(context.every((e) => item.data.files[e.path].includes(e.text))).toBe(
    true,
  );
  expect(context.reduce((n, e) => n + e.text.length, 0)).toBeLessThanOrEqual(
    7200,
  );
  expect(
    focusedContext(item, "Zprovozni přepínač jazyka").map(
      (v) => JSON.parse(v).path,
    ),
  ).toContain("app.js");
});
