import { useActionDialog } from "./action-dialog";
import { useState } from "react";
import { type Props, MD } from "./editors";
import { attempt } from "../client";
// Markdown is the canonical, diffable slide format.
export default function Slides({
  a,
  edit,
  attach,
}: Pick<Props, "a" | "edit" | "attach">) {
  const ask = useActionDialog();
  const [index, set] = useState(0),
    [present, P] = useState(false),
    theme = a.data.theme ?? "34306E";
  const slides = a.data.text.split("\n---\n"),
    i = Math.min(index, slides.length - 1);
  const [title, ...lines] = slides[i].split("\n"),
    body = lines.join("\n");
  function save(n = i) {
    edit({ text: slides.join("\n---\n") });
    set(n);
  }
  function move(n: number) {
    const [s] = slides.splice(i, 1);
    slides.splice(n, 0, s);
    save(n);
  }
  async function exportDeck() {
    const host = window as unknown as Window & {
      PptxGenJS?: typeof import("pptxgenjs").default;
    };
    if (!host.PptxGenJS)
      await new Promise<void>((ok, fail) => {
        const s = document.createElement("script");
        s.src = "/pptx.js";
        s.onload = () => ok();
        s.onerror = () => fail(Error("Nelze načíst export PPTX"));
        document.head.append(s);
      });
    const d = new host.PptxGenJS!();
    d.layout = "LAYOUT_WIDE";
    for (const text of slides) {
      const [heading, ...rest] = text.split("\n"),
        s = d.addSlide();
      s.background = { color: theme };
      s.addText(heading.replace(/^#+ /, ""), {
        x: 0.8,
        y: 0.7,
        w: 11.5,
        h: 1.5,
        fontSize: 34,
        bold: true,
        color: "FFFFFF",
        fit: "shrink",
      });
      const table = rest
        .filter((x) => x.startsWith("|") && !/^\|[-:| ]+$/.test(x))
        .map((x) =>
          x
            .split("|")
            .slice(1, -1)
            .map((c) => c.trim()),
        );
      s.addText(rest.filter((x) => !x.startsWith("|")).join("\n"), {
        x: 0.8,
        y: 2.4,
        w: 11.5,
        h: table.length ? 1.6 : 4.2,
        fontSize: 22,
        color: "FFFFFF",
        fit: "shrink",
        valign: "top",
      });
      if (
        table.length &&
        table[0].length &&
        table.every((x) => x.length === table[0].length)
      )
        s.addTable(
          table.map((row) => row.map((text) => ({ text }))),
          { x: 0.8, y: 4.2, w: 11, fill: { color: "FFFFFF" }, fontSize: 14 },
        );
    }
    await d.writeFile({ fileName: a.name + ".pptx" });
  }
  return (
    <div className={"scroll deck " + (present ? "present" : "")}>
      <div className="bar">
        <button disabled={!i} onClick={() => set(i - 1)}>
          ←
        </button>
        {i + 1} / {slides.length}
        <button disabled={i === slides.length - 1} onClick={() => set(i + 1)}>
          →
        </button>
        <button onClick={() => P(!present)}>
          {present ? "Ukončit" : "Prezentovat"}
        </button>
        <select
          aria-label="Motiv snímků"
          value={theme}
          onChange={(e) => edit({ theme: e.target.value as typeof theme })}
        >
          <option value="34306E">Indigo</option>
          <option value="123F3B">Les</option>
          <option value="252634">Grafit</option>
        </select>
        {!present && (
          <>
            <button
              onClick={() => {
                slides.splice(
                  i + 1,
                  0,
                  "# Snímek " + (slides.length + 1) + "\n",
                );
                save(i + 1);
              }}
            >
              + Snímek
            </button>
            <button disabled={!i} onClick={() => move(i - 1)}>
              Výš
            </button>
            <button
              disabled={i === slides.length - 1}
              onClick={() => move(i + 1)}
            >
              Níž
            </button>
            <button
              disabled={slides.length === 1}
              onClick={async () => {
                if (
                  (await ask({
                    title: "Odebrat snímek",
                    accept: "Odebrat",
                  })) !== null
                ) {
                  slides.splice(i, 1);
                  save(Math.max(0, i - 1));
                }
              }}
            >
              Odebrat
            </button>
            <button onClick={() => attach(slides[i])}>
              Připojit snímek AI
            </button>
            <button onClick={() => attempt(exportDeck)}>PPTX</button>
          </>
        )}
      </div>
      <div className="slide" style={{ background: "#" + theme }}>
        <h2>{title.replace(/^#+ /, "")}</h2>
        <MD text={body} />
      </div>
      {!present && (
        <>
          <div className="tabs">
            {slides.map((x, j) => (
              <button key={j} onClick={() => set(j)}>
                {j + 1} · {x.split("\n")[0].slice(0, 20)}
              </button>
            ))}
          </div>
          <input
            aria-label="Titulek snímku"
            value={title.replace(/^#+ /, "")}
            onChange={(e) => {
              slides[i] = "# " + e.target.value + "\n" + body;
              save();
            }}
          />
          <textarea
            aria-label="Text snímku"
            value={body}
            onChange={(e) => {
              slides[i] = title + "\n" + e.target.value;
              save();
            }}
          />
          <small>
            Snímky odděluje samostatný řádek --- v dokumentu. Motiv se ukládá s
            dokumentem.
          </small>
        </>
      )}
    </div>
  );
}
