import { useActionDialog } from "./action-dialog";
import { useRef, useState } from "react";
import type { Props } from "./editors";
import { MD } from "./markdown-view";
import { attempt } from "../client";

type Pptx = typeof import("pptxgenjs").default;
let runtime: Promise<Pptx> | undefined;
function deckRuntime() {
  const host = window as unknown as Window & { PptxGenJS?: Pptx };
  if (typeof host.PptxGenJS === "function") return Promise.resolve(host.PptxGenJS);
  runtime ??= new Promise<Pptx>((resolve, reject) => {
    const script = document.createElement("script");
    const finish = (result?: Pptx) => {
      clearTimeout(timer);
      script.onload = null;
      script.onerror = null;
      script.remove();
      if (result) resolve(result);
      else reject(Error("Export PPTX se nenačetl. Zkontroluj připojení a zkus to znovu."));
    };
    const timer = setTimeout(finish, 15000);
    script.src = "/pptx.js";
    script.onload = () => finish(typeof host.PptxGenJS === "function" ? host.PptxGenJS : undefined);
    script.onerror = () => finish();
    document.head.append(script);
  }).catch((error) => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

// Markdown is the canonical, diffable slide format.
export default function Slides({
  a,
  edit,
  attach,
}: Pick<Props, "a" | "edit" | "attach">) {
  const ask = useActionDialog();
  const exporting = useRef(false);
  const [exportBusy, setExportBusy] = useState(false);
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
    if (exporting.current) return;
    exporting.current = true;
    setExportBusy(true);
    try {
      const Deck = await deckRuntime();
      await writeDeck(new Deck());
    } finally {
      exporting.current = false;
      setExportBusy(false);
    }
  }
  async function writeDeck(d: InstanceType<Pptx>) {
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
            <button disabled={exportBusy} onClick={() => attempt(exportDeck)}>
              {exportBusy ? "Exportuji…" : "PPTX"}
            </button>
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
