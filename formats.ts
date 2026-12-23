import { create, safePath, sensitive, type Item } from "./core";
import { download, notify } from "./client";
import Papa from "papaparse";
import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
import {
  encodedAssetLength, encodeRaster, maxAssetBytes, maxTotalBase64Length,
  rasterMime, webAssets, type WebAssets,
} from "./web-assets";
export async function read(f: File, reportSkipped = (count: number) =>
  notify("ZIP nebyl načten celý. Vynecháno souborů: " + count +
    ". Zkontroluj velikost, kódování a citlivé údaje. Původní archiv si ponech.")) {
  if (f.size > 8000000) throw Error("Limit 8 MB");
  const ext = f.name.split(".").pop()!.toLowerCase(),
    a = create(
      ["csv", "xlsx"].includes(ext)
        ? "Tabulky"
        : ["html", "js", "css", "zip", "tsx", "jsx", "ts"].includes(ext)
          ? "Aplikace"
          : "Dokumenty",
      f.name.replace(/\.[^.]+$/, ""),
    ),
    d = a.data;
  const buf = await f.arrayBuffer();
  if (["docx", "xlsx", "pdf", "pptx"].includes(ext))
    notify(
      "Převod může změnit sazbu, formátování a vzorce. PDF se načte jako text bez OCR.",
    );
  if (["docx", "xlsx", "zip", "pptx"].includes(ext)) {
    let total = 0,
      count = 0,
      fileCount = 0,
      encodedImages = 0;
    let zip: ReturnType<typeof unzipSync>;
    try {
      zip = unzipSync(new Uint8Array(buf), {
      filter: (entry) => {
        if ((total += entry.originalSize) > 24000000 || ++count > 1500)
          throw Error("Velký archiv");
        if (!entry.name.endsWith("/")) fileCount++;
        if (ext === "pptx")
          return (
            entry.originalSize < 500000 &&
            /^ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide\d+\.xml)$/.test(
              entry.name,
            )
          );
        if (ext !== "zip" || !safePath(entry.name)) return false;
        if (!rasterMime(entry.name)) return entry.originalSize < 200000;
        if (entry.originalSize > maxAssetBytes)
          throw Error("Obrázek je větší než 2 MB: " + entry.name);
        encodedImages += encodedAssetLength(entry.originalSize);
        if (encodedImages > maxTotalBase64Length) throw Error("ZIP obsahuje příliš velkou sadu obrázků.");
        return true;
      },
      });
    } catch (error) {
      if (error instanceof Error && "code" in error)
        throw Error(ext === "zip"
          ? "ZIP se nepodařilo načíst. Vyber nepoškozený archiv."
          : "Soubor Office se nepodařilo načíst. Zkus ho znovu uložit v původní aplikaci.");
      throw error;
    }
    if (ext === "pptx") {
      d.text = (await import("./presentation")).slidesFromOffice(zip);
      return a;
    }
    if (ext === "zip") {
      d.files = {};
      const assets: WebAssets = {};
      for (const [k, v] of Object.entries(zip)) {
        if (rasterMime(k)) {
          assets[k] = encodeRaster(k, v);
          continue;
        }
        const s = strFromU8(v);
        if (!s.includes("\0") && !sensitive(s) && !s.includes("�"))
          d.files[k] = s;
      }
      if (!Object.keys(d.files).length) throw Error("Bez textových souborů");
      if (Object.keys(assets).length) {
        const paths = new Set(Object.keys(d.files).map((path) => path.toLowerCase()));
        for (const path of Object.keys(assets)) {
          if (paths.has(path.toLowerCase()))
            throw Error("Obrázek koliduje s jiným souborem projektu: " + path);
          paths.add(path.toLowerCase());
        }
        d.assets = webAssets.parse(assets);
      }
      const skipped = fileCount - Object.keys(d.files).length - Object.keys(assets).length;
      if (skipped > 0) reportSkipped(skipped);
      return a;
    }
  }
  if (ext === "docx") {
    const m = await import("mammoth"),
      T = (await import("turndown")).default,
      t = new T({ headingStyle: "atx" });
    t.use((await import("turndown-plugin-gfm")).gfm);
    t.remove(["img", "script", "style"]);
    const html = (await m.convertToHtml({ arrayBuffer: buf })).value;
    d.text = t.turndown(
      html.replace(
        /<table><tr>(.*?)<\/tr>/gs,
        (_, row: string) =>
          "<table><thead><tr>" + row.replaceAll("td>", "th>") + "</tr></thead>",
      ),
    );
  } else if (ext === "pdf") {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const task = pdf.getDocument({ data: buf });
    try {
      const doc = await task.promise;
      if (doc.numPages > 150) throw Error("PDF má více než 150 stran. Nahraj kratší část.");
      for (let i = 1; i <= doc.numPages; i++) {
        const p = await doc.getPage(i);
        try {
          d.text +=
            (await p.getTextContent()).items
              .map((v) => ("str" in v ? v.str + (v.hasEOL ? "\n" : " ") : ""))
              .join("") + "\n\n";
        } finally {
          p.cleanup();
        }
      }
    } catch (error) {
      if (error instanceof Error && error.name === "InvalidPDFException")
        throw Error("PDF se nepodařilo načíst. Vyber nepoškozený soubor.");
      if (error instanceof Error && error.name === "PasswordException")
        throw Error("PDF je chráněné heslem. Nahraj odemčenou kopii.");
      throw error;
    } finally {
      await task.destroy().catch(() => {});
    }
    if (!d.text.trim()) throw Error("PDF neobsahuje čitelný text. U skenu použij nejdřív rozpoznání textu.");
  } else if (ext === "xlsx") {
    const E = await import("exceljs/dist/exceljs.min.js"),
      w = new E.Workbook();
    await w.xlsx.load(buf);
    d.sheets = {};
    const supported = (name: string) => /^[\p{L}\d _-]{1,31}$/u.test(name) &&
      !Object.hasOwn(Object.prototype, name);
    const reserved = new Set(w.worksheets.filter((s) => supported(s.name)).map((s) => s.name));
    w.eachSheet((s, i) => {
      if (s.rowCount > 500 || s.columnCount > 26) throw Error("Limit Z500");
      let n = i;
      let name = s.name;
      if (!supported(name)) {
        do name = "List" + n++; while (reserved.has(name));
        reserved.add(name);
      }
      d.sheets[name] = Array.from({ length: s.rowCount }, (_, y) =>
        Array.from({ length: s.columnCount }, (_, x) => {
          const c = s.getCell(y + 1, x + 1);
          return c.formula ? "=" + c.formula : c.text;
        }),
      );
    });
    if (!Object.keys(d.sheets).length) throw Error("Bez listů");
  } else {
    const s = new TextDecoder("utf-8", { fatal: true }).decode(buf);
    if (s.includes("\0")) throw Error("Binární soubor");
    if (ext === "csv") {
      const rows = Papa.parse<string[]>(s, { skipEmptyLines: true }).data;
      if (rows.length > 500 || rows.some((r) => r.length > 26))
        throw Error("Limit Z500");
      d.sheets.List1 = rows;
    } else if (a.kind === "Aplikace" && safePath(f.name))
      d.files = { [ext === "html" ? "index.html" : f.name]: s };
    else if (["txt", "md"].includes(ext)) d.text = s;
    else throw Error("Nepodporovaný typ");
  }
  return a;
}
export async function save(a: Item, ext: string, sheet = "List1") {
  const d = a.data,
    name = a.name + "." + ext;
  if (ext === "zip")
    return download(
      name,
      new Blob([
        new Uint8Array(
          zipSync(
            Object.fromEntries([
              ...Object.entries(d.files).map(([k, v]) => [k, strToU8(v)]),
              ...Object.entries(d.assets ?? {}).map(([k, v]) => [
                k, [Uint8Array.from(atob(v), (byte) => byte.charCodeAt(0)), { level: 0 }],
              ]),
            ]),
          ),
        ),
      ]),
    );
  if (ext === "csv")
    return download(
      name,
      Papa.unparse(d.sheets[sheet], { escapeFormulae: true }),
    );
  if (ext === "xlsx") {
    const E = await import("exceljs/dist/exceljs.min.js"),
      w = new E.Workbook();
    for (const [k, rows] of Object.entries(d.sheets)) {
      const s = w.addWorksheet(k);
      for (const row of rows)
        s.addRow(
          row.map((v) =>
            v.startsWith("=") &&
            !/[^\dA-Z\s(),.:=+*/;<>-]/i.test(v) &&
            !/[a-z]{2,}\s*\(/gi.test(
              v.replace(/\b(sum|average|min|max|count|if)\s*\(/gi, "("),
            )
              ? { formula: v.slice(1) }
              : Number.isFinite(+v) && String(+v) === v &&
                  (!Number.isInteger(+v) || Math.abs(+v) < 1e15)
                ? +v
                : v,
          ),
        );
    }
    return download(name, new Blob([await w.xlsx.writeBuffer()]));
  }
  if (ext === "docx") {
    const D = await import("docx"),
      { marked } = await import("marked");
    const runs = (s: string) =>
      s.split(/(\*\*.*?\*\*|\*.*?\*)/g).map(
        (t) =>
          new D.TextRun({
            text: t.replace(/^\*{1,2}|\*{1,2}$/g, ""),
            bold: t.startsWith("**"),
            italics: t.startsWith("*") && !t.startsWith("**"),
          }),
      );
    const children: (
      InstanceType<typeof D.Paragraph> | InstanceType<typeof D.Table>
    )[] = [];
    for (const t of marked.lexer(d.text)) {
      if (t.type === "table")
        children.push(
          new D.Table({
            rows: [t.header, ...t.rows].map(
              (row) =>
                new D.TableRow({
                  children: row.map(
                    (c: { text: string }) =>
                      new D.TableCell({
                        children: [new D.Paragraph({ children: runs(c.text) })],
                      }),
                  ),
                }),
            ),
          }),
        );
      else if (t.type === "list")
        for (const v of t.items)
          children.push(
            new D.Paragraph({ bullet: { level: 0 }, children: runs(v.text) }),
          );
      else
        children.push(
          new D.Paragraph({
            children: runs("text" in t ? t.text : t.raw),
            heading:
              t.type === "heading"
                ? [
                    D.HeadingLevel.HEADING_1,
                    D.HeadingLevel.HEADING_2,
                    D.HeadingLevel.HEADING_3,
                  ][t.depth - 1]
                : undefined,
          }),
        );
    }
    return download(
      name,
      await D.Packer.toBlob(new D.Document({ sections: [{ children }] })),
    );
  }
  download(name, d.text);
}
