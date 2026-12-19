import { strFromU8 } from "fflate";

function xml(entries: Record<string, Uint8Array>, path: string) {
  const file = entries[path];
  if (!file) throw Error("V prezentaci chybí " + path);
  const text = strFromU8(file);
  if (/<!DOCTYPE|<!ENTITY/i.test(text))
    throw Error("Dokument obsahuje nepovolené XML deklarace.");
  const document = new DOMParser().parseFromString(text, "application/xml");
  if (document.getElementsByTagName("parsererror").length)
    throw Error("Poškozené XML prezentace.");
  return document;
}
function tags(parent: Document | Element, name: string) {
  return Array.from(parent.getElementsByTagNameNS("*", name));
}
function text(element: Element) {
  return tags(element, "t")
    .map((run) => run.textContent || "")
    .join("")
    .replace(/[\r\n]+/g, " ")
    .replace(/[<>]/g, (character) => (character === "<" ? "&lt;" : "&gt;"));
}

export function slidesFromOffice(entries: Record<string, Uint8Array>) {
  const presentation = xml(entries, "ppt/presentation.xml");
  const relations = xml(entries, "ppt/_rels/presentation.xml.rels");
  const paths = new Map(
    tags(relations, "Relationship").flatMap((relation) => {
      const id = relation.getAttribute("Id");
      const path = (relation.getAttribute("Target") || "").replace(
        /^\/ppt\//,
        "",
      );
      return id &&
        /^slides\/slide\d+\.xml$/.test(path) &&
        relation.getAttribute("TargetMode") !== "External"
        ? [[id, "ppt/" + path] as const]
        : [];
    }),
  );
  const slides = tags(presentation, "sldId");
  if (!slides.length || slides.length > 100)
    throw Error("Prezentace musí obsahovat 1 až 100 snímků.");
  return slides
    .map((slide, index) => {
      const id = Array.from(slide.attributes).find(
        (attribute) => attribute.localName === "id" && !!attribute.namespaceURI,
      )?.value;
      const source = xml(
        entries,
        paths.get(id || "") || "snímek " + (index + 1),
      );
      const paragraphs = tags(source, "sp")
        .flatMap((shape) => tags(shape, "p").map(text))
        .filter(Boolean);
      const heading = paragraphs.shift() || "Snímek " + (index + 1);
      const tables = tags(source, "tbl")
        .map((table) => {
          const rows = tags(table, "tr").map((row) =>
            tags(row, "tc").map((cell) => text(cell).replaceAll("|", "\\|")),
          );
          const width = rows[0]?.length;
          if (!width || !rows.every((row) => row.length === width)) return "";
          const [header, ...rest] = rows;
          return [header, header.map(() => "---"), ...rest]
            .map((row) => "| " + row.join(" | ") + " |")
            .join("\n");
        })
        .filter(Boolean);
      return ["# " + heading, ...paragraphs, ...tables].join("\n\n");
    })
    .join("\n---\n");
}
