import { expect, test } from "vitest";
import { create } from "./core";
import { anchorPatch } from "./anchor";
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
