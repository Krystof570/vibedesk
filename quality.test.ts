import { expect, test } from "vitest";
import { create } from "./core";
import { anchorPatch } from "./anchor";
import { contextualChange, focusedContext } from "./agent";
import { subtasks } from "./understanding";
import { withViewport } from "./site-guidance";
import { repairPrompt, originalRequest, verifyChange } from "./verify";
import { problems } from "./app/diagnostics";
import { unzipSync, strFromU8 } from "fflate";
import { readFileSync } from "node:fs";
import { parseProposal } from "./generation";
import { memoryContext } from "./project-context";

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

test("the saved Studio Pramen output is now reported as broken", () => {
  const files = Object.fromEntries(
    Object.entries(
      unzipSync(readFileSync("docs/v2.1/studio-pramen/po-benchmarku.zip")),
    ).map(([path, data]) => [path, strFromU8(data)]),
  );
  const found = JSON.stringify(problems(files));
  expect(found).toContain("#form-confirmation zůstane skrytý");
  expect(found).toContain("nemá co přeložit na 12 stránkách");
});

test("a multi-page task retains its explicitly named files under a wire budget", () => {
  const item = app();
  const paths = Array.from({ length: 8 }, (_, position) => `sekce-${position}.html`);
  item.data.files = Object.fromEntries(paths.map((path) => [
    path,
    '<nav>Menu</nav>\n' + '<p title="nějaký text">Sekce</p>\n'.repeat(800),
  ]));
  item.data.files["unrelated.html"] = "<main>Faktura</main>";
  const entries = focusedContext(item, "Oprav navigaci v " + paths.join(", "));
  expect(new Set(entries.map((entry) => JSON.parse(entry).path))).toEqual(new Set(paths));
  expect(new TextEncoder().encode(entries.join("\n")).length).toBeLessThanOrEqual(12000);
  for (const entry of entries.map((line) => JSON.parse(line))) {
    expect(item.data.files[entry.path]).toContain(entry.text);
    expect(entry.rev).toBe(item.rev);
  }
});

test("memory preserves standing requirements and prioritizes relevant notes once", () => {
  const memory = [
    "Sazba ceníku se mění v dubnu\nNepoužívat starou značku",
    "Sazba ceníku se mění v dubnu",
    "Všechny ceny jsou v Kč",
    "",
    "Věrnostní program",
    "",
    "Rozvržení pro mobil",
  ];
  const text = memoryContext(memory, "Uprav ceník a sazbu");
  expect(text.map((entry) => entry.text)).toContain("Všechny ceny jsou v Kč");
  expect(text.filter((entry) => entry.text.includes("Sazba ceníku"))).toHaveLength(1);
  expect(text.map((entry) => entry.text)).not.toContain("Nepoužívat starou značku");
});

test("verification catches missing values and styles that match nothing", () => {
  const before = {
    "index.html": '<h1 class="title">Ahoj</h1><p>500 Kč</p>',
    "s.css": ".title { color: red }",
  };
  expect(
    verifyChange("Udělej stránku elegantnější", before, {
      ...before,
      "s.css": ".title { color: red }\n.hero-elegant { padding: 2.5rem }",
    }),
  ).toEqual([expect.stringContaining(".hero-elegant")]);
  expect(
    verifyChange("Změň cenu na 800 Kč", before, {
      ...before,
      "index.html": '<h1 class="title">Ahoj</h1><p>600 Kč</p>',
    }),
  ).toEqual([expect.stringContaining("800 Kč")]);
  expect(
    verifyChange("Změň cenu na 800 Kč a nadpis „Ahoj“ na „Vítejte“", before, {
      ...before,
      "index.html": '<h1 class="title">Vítejte</h1><p>800&nbsp;Kč</p>',
    }),
  ).toEqual([]);
  expect(verifyChange("V cenik.html změň cenu na 800 Kč", {
    "cenik.html": "<p>500 Kč</p>",
    "archiv.html": "<p>800 Kč</p>",
  }, {
    "cenik.html": "<p>600 Kč</p>",
    "archiv.html": "<p>800 Kč</p>",
  })).toEqual([expect.stringContaining("„800 Kč“ v cenik.html")]);
});

test("repair attempts keep the original request and stop at the limit", () => {
  const first = repairPrompt("Změň cenu na 800 Kč", ["Chybí cena."], 2)!;
  const second = repairPrompt(first, ["Stále chybí."], 2)!;
  expect(originalRequest(second)).toBe("Změň cenu na 800 Kč");
  expect(contextualChange(first)).toBe(true);
  expect(repairPrompt(second, ["x"], 2)).toBeUndefined();
});

test("a batched build is not rejected for attributes of pages not written yet", () => {
  expect(
    problems({
      "index.html": "",
      "app.js": 'document.querySelectorAll("[data-i18n]");',
    }),
  ).toEqual([]);
});

test("released pages always declare a mobile viewport, exactly once", () => {
  const out = withViewport({
    "index.html": "<html><head></head><body></body></html>",
    "a.html": '<head><meta name="viewport" content="width=device-width"></head>',
    "a.js": "<head>",
  });
  expect(out["index.html"]).toContain('name="viewport"');
  expect(out["a.html"].match(/viewport/g)).toHaveLength(1);
  expect(out["a.js"]).toBe("<head>");
});
