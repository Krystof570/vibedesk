import { compilePreview, scriptEntry } from "./compile";
import { problems, pretty } from "./diagnostics";
import { useMemo } from "react";
import { highlightTree, classHighlighter } from "@lezer/highlight";
import type { ReactNode } from "react";
import { useState, useRef, useEffect } from "react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import { diffLines } from "diff";
import { type Item, type Content, type Graph, create, safePath } from "../core";
import { engine, letter, bounds, point } from "../formula";
import { attempt, download, notify } from "../client";
import { save } from "../formats";
import Chart from "chart.js/auto";
import dynamic from "next/dynamic";
const CM = dynamic(() => import("@uiw/react-codemirror"), {
  ssr: false,
  loading: () => <p>Načítám editor…</p>,
});
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
function highlighted(source: string, language: string) {
  const parser =
    language === "html"
      ? html().language.parser
      : language === "css"
        ? css().language.parser
        : /^(js|javascript|ts|typescript|json)$/.test(language)
          ? javascript({ typescript: true }).language.parser
          : null;
  if (!parser || source.length > 50000) return source;
  const nodes: ReactNode[] = [];
  let pos = 0;
  highlightTree(parser.parse(source), classHighlighter, (start, end, style) => {
    nodes.push(
      source.slice(pos, start),
      <span className={style} key={start}>
        {source.slice(start, end)}
      </span>,
    );
    pos = end;
  });
  return [...nodes, source.slice(pos)];
}
export function MD({ text }: { text: string }) {
  return (
    <div className="md">
      <Markdown
        remarkPlugins={[gfm]}
        components={{
          code: ({ className, children }) => (
            <code className={className}>
              {className && typeof children === "string"
                ? highlighted(children, className.replace(/^language-/, ""))
                : children}
            </code>
          ),
          pre: ({ children }) => (
            <details open className="snippet">
              <summary>Zdrojový kód</summary>
              <button
                onClick={(e) =>
                  attempt(() =>
                    navigator.clipboard.writeText(
                      e.currentTarget.nextElementSibling?.textContent || "",
                    ),
                  )
                }
              >
                Kopírovat kód
              </button>
              <pre>{children}</pre>
            </details>
          ),
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ href, children }) => (
            <a target="_blank" rel="noopener noreferrer" href={href}>
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
// Live overview of a running generation. Everything shown comes from real
// state (the phase itself is already in the message card): the time since the request started, the selected
// model and the @@FILE blocks already present in the stream.
export function Activity({
  since,
  model,
  stream,
}: {
  since: number;
  model: string;
  stream: string;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const files = Array.from(stream.matchAll(/^@@FILE (.+)$/gm), (m) => ({
    path: m[1],
    done: stream.slice(m.index).includes("\n@@END"),
  }));
  const seconds = since ? Math.max(0, Math.round((now - since) / 1000)) : 0;
  return (
    <div className="activity" aria-label="Právě probíhá">
      <div className="top">
        <span className="pulse" aria-hidden="true" />
        <strong>Právě probíhá</strong>
        <span className="meta">
          <span>{seconds} s</span>
          {model && <span>{model}</span>}
          {stream && <span>{stream.length.toLocaleString("cs")} znaků</span>}
        </span>
      </div>
      {files.length > 0 && (
        <ul>
          {files.map((f) => (
            <li key={f.path} className={f.done ? "done" : ""}>
              {f.done ? "✓" : "…"} {f.path}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
// Unchanged stretches longer than this many lines (beyond the three lines of
// context kept next to every change) are folded into a closed <details>.
const FOLD_MIN = 5;
export function Diff({ before, after }: { before: string; after: string }) {
  const model = useMemo(() => {
    const parts = diffLines(before, after, { timeout: 300 });
    if (!parts) return undefined;
    // Added and unchanged rows carry the new line number, removed rows the old one.
    const rows: { kind: "add" | "del" | "ctx"; n: number; text: string }[] = [];
    let oldLine = 1,
      newLine = 1;
    for (const part of parts) {
      const lines = part.value.split("\n");
      if (lines.at(-1) === "") lines.pop();
      for (const text of lines) {
        if (part.added) rows.push({ kind: "add", n: newLine++, text });
        else if (part.removed) rows.push({ kind: "del", n: oldLine++, text });
        else {
          rows.push({ kind: "ctx", n: newLine++, text });
          oldLine++;
        }
      }
    }
    return rows;
  }, [before, after]);
  if (!model) return <pre>Příliš velká změna</pre>;
  const added = model.filter((r) => r.kind === "add").length,
    removed = model.filter((r) => r.kind === "del").length;
  const line = (r: (typeof model)[number], key: string) => (
    <span
      key={key}
      className={"ln" + (r.kind === "ctx" ? "" : " " + r.kind)}
      data-n={r.n}
      data-m={r.kind === "add" ? "+" : r.kind === "del" ? "−" : " "}
    >
      {r.text + "\n"}
    </span>
  );
  const nodes: React.ReactNode[] = [];
  for (let i = 0; i < model.length;) {
    if (model[i].kind !== "ctx") {
      nodes.push(line(model[i], "r" + i));
      i++;
      continue;
    }
    let j = i;
    while (j < model.length && model[j].kind === "ctx") j++;
    const head = i === 0 ? 0 : 3,
      tail = j === model.length ? 0 : 3,
      hidden = j - i - head - tail;
    if (hidden >= FOLD_MIN) {
      for (let k = i; k < i + head; k++) nodes.push(line(model[k], "r" + k));
      nodes.push(
        <details className="fold" key={"f" + i}>
          <summary>{hidden} nezměněných řádků</summary>
          {model
            .slice(i + head, j - tail)
            .map((r, k) => line(r, "h" + i + "-" + k))}
        </details>,
      );
      for (let k = j - tail; k < j; k++) nodes.push(line(model[k], "r" + k));
    } else for (let k = i; k < j; k++) nodes.push(line(model[k], "r" + k));
    i = j;
  }
  return (
    <>
      <div className="diffStat" aria-label="Souhrn změn">
        {added || removed ? (
          <>
            <b className="plus">+{added}</b>
            <b className="minus">−{removed}</b>
            <span>řádků</span>
          </>
        ) : (
          <span>Beze změn</span>
        )}
      </div>
      <pre className="diff">{nodes}</pre>
    </>
  );
}
export type Props = {
  a: Item;
  dark?: boolean;
  edit: (v: Partial<Content>, bulk?: boolean) => void;
  add: (a: Item) => void;
  items: Item[];
  inspect?: (
    prompt: string,
    paths: string[],
    mode: "EDIT" | "DEBUG" | "ASK",
    runOnce?: boolean,
  ) => void;
  attach: (s: string, path?: string, position?: number) => void;
  documentAction?: (
    text: string,
    position: number,
    instruction: string,
    explain: boolean,
  ) => void;
};
const Slides = dynamic(() => import("./slides"), { ssr: false });
export function Doc({ a, edit, attach, documentAction }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null),
    [view, V] = useState(false),
    [selection, setSelection] = useState<{ from: number; to: number }>(),
    [focusMode, setFocusMode] = useState(false),
    [rich, setRich] = useState(false),
    [initial, initialText] = useState(""),
    converter = useRef<import("turndown") | null>(null),
    richEl = useRef<HTMLElement>(null),
    [slides, slide] = useState(false),
    s = a.data.text;
  const initialMarkup = useMemo(
    () => (
      <div className="md">
        <Markdown
          remarkPlugins={[gfm]}
          components={{ img: ({ alt }) => <span>{alt}</span> }}
        >
          {initial}
        </Markdown>
      </div>
    ),
    [initial],
  );
  const draft = a.data.richDraft;
  const diverged = !!draft && draft.base !== s;
  function insert(l: string, r: string) {
    const el = ref.current!;
    edit({
      text:
        s.slice(0, el.selectionStart) +
        l +
        (s.slice(el.selectionStart, el.selectionEnd) || "Text") +
        r +
        s.slice(el.selectionEnd),
    });
    el.focus();
  }
  return (
    <>
      <div className="bar">
        <button
          aria-pressed={focusMode}
          onClick={() => setFocusMode(!focusMode)}
        >
          {focusMode ? "Zobrazit nástroje" : "Soustředění"}
        </button>
        {!focusMode && (
          <>
            <span className="sep" aria-hidden="true" />
            <button disabled={rich} onClick={() => slide(!slides)}>
              {slides ? "Dokument" : "Snímky"}
            </button>
            {!rich && !slides && (
              <button
                onClick={() =>
                  attempt(async () => {
                    const T = (await import("turndown")).default;
                    const t = new T({
                      headingStyle: "atx",
                      codeBlockStyle: "fenced",
                    });
                    t.use((await import("turndown-plugin-gfm")).gfm);
                    converter.current = t;
                    V(false);
                    initialText(draft?.text ?? s);
                    setRich(true);
                  })
                }
              >
                {draft ? "Pokračovat v konceptu" : "Vizuální úpravy"}
              </button>
            )}
            {rich && (
              <>
                <small>
                  Koncept se ukládá zvlášť. Pro export ho převeď do Markdownu.
                </small>
                {diverged && (
                  <strong role="alert">
                    Zdroj se mezitím změnil. Zkopíruj koncept a změny sluč
                    ručně.
                  </strong>
                )}
                {["bold", "italic", "insertUnorderedList"].map((cmd, i) => (
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    key={cmd}
                    onClick={() => document.execCommand(cmd)}
                  >
                    {["Tučně", "Kurzíva", "Seznam"][i]}
                  </button>
                ))}
                <button
                  disabled={diverged}
                  onClick={() => {
                    if (draft)
                      edit({ text: draft.text, richDraft: undefined }, true);
                    setRich(false);
                  }}
                >
                  Převést do Markdownu
                </button>
                <button onClick={() => setRich(false)}>Zpět ke zdroji</button>
                <button
                  onClick={() => {
                    if (draft && !confirm("Zahodit vizuální koncept?")) return;
                    if (draft) edit({ richDraft: undefined }, true);
                    setRich(false);
                  }}
                >
                  Zahodit změny
                </button>
              </>
            )}
            {!view && !rich && !slides && (
              <>
                <span className="sep" aria-hidden="true" />
                <details>
                  <summary>Obsah</summary>
                  {[...s.matchAll(/^#+ .+/gm)].map((m, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        ref.current?.focus();
                        ref.current?.setSelectionRange(
                          m.index!,
                          m.index! + m[0].length,
                        );
                      }}
                    >
                      {m[0]}
                    </button>
                  ))}
                </details>
                <button
                  onClick={() => {
                    const old = prompt("Hledat");
                    if (old) {
                      const val = prompt("Nahradit za");
                      if (val != null && confirm("Nahradit všechny výskyty?"))
                        edit({ text: s.replaceAll(old, () => val) }, true);
                    }
                  }}
                >
                  Nahradit
                </button>
                <button
                  onClick={() => {
                    const note = prompt("Komentář");
                    if (note) insert("", "\n> Poznámka: " + note + "\n");
                  }}
                >
                  Komentář
                </button>
              </>
            )}
            {!view && !rich && !slides && (
              <>
                <span className="sep" aria-hidden="true" />
                {Object.entries({
                  H1: ["# ", "", "Nadpis 1. úrovně"],
                  H2: ["## ", "", "Nadpis 2. úrovně"],
                  B: ["**", "**", "Tučně"],
                  I: ["*", "*", "Kurzíva"],
                  "•": ["- ", "", "Odrážka"],
                  Odkaz: ["[", "](https://)", "Vložit odkaz"],
                  Tabulka: [
                    "\n| A | B |\n|---|---|\n| ",
                    " |  |\n",
                    "Vložit tabulku",
                  ],
                }).map(([k, [l, r, hint]]) => (
                  <button key={k} title={hint} onClick={() => insert(l, r)}>
                    {k}
                  </button>
                ))}
              </>
            )}
            {!view && !rich && !slides && (
              <>
                <span className="sep" aria-hidden="true" />
                <button
                  onClick={() => {
                    const q = prompt("Hledat");
                    if (q) {
                      const e = ref.current!,
                        i = s.indexOf(q, e.selectionEnd),
                        j = i < 0 ? s.indexOf(q) : i;
                      if (j < 0) return notify("Nenalezeno");
                      e.focus();
                      e.setSelectionRange(j, j + q.length);
                    }
                  }}
                >
                  Hledat
                </button>
                <button
                  onClick={() => {
                    const e = ref.current!;
                    attach(
                      s.slice(e.selectionStart, e.selectionEnd) || s,
                      undefined,
                      e.selectionStart === e.selectionEnd
                        ? undefined
                        : e.selectionStart,
                    );
                  }}
                >
                  Do kontextu
                </button>
              </>
            )}
            <span className="sep" aria-hidden="true" />
            <button disabled={rich || slides} onClick={() => V(!view)}>
              {view ? "Upravit" : "Náhled"}
            </button>
            <span className="sep" aria-hidden="true" />
            {["md", "txt", "docx"].map((e) => (
              <button
                disabled={rich}
                key={e}
                title={
                  {
                    md: "Stáhnout jako Markdown (.md)",
                    txt: "Stáhnout jako prostý text (.txt)",
                    docx: "Stáhnout jako dokument Word (.docx)",
                  }[e]
                }
                onClick={() => attempt(() => save(a, e))}
              >
                {e.toUpperCase()}
              </button>
            ))}
            <button
              title="Uložit jako PDF (tisk)"
              disabled={rich || slides}
              onClick={() => {
                V(true);
                setTimeout(() => window.print(), 200);
              }}
            >
              PDF
            </button>
          </>
        )}
      </div>
      {!view &&
        !rich &&
        !slides &&
        selection &&
        selection.to > selection.from &&
        !focusMode && (
          <div className="bar" aria-label="Akce pro vybraný text">
            {(
              [
                ["Vylepšit", "Vylepši styl vybraného textu a zachovej význam."],
                ["Zkrátit", "Zkrať vybraný text."],
                ["Rozšířit", "Rozšiř vybraný text a drž se jeho obsahu."],
                ["Přeložit", "Přelož vybraný text do angličtiny."],
                ["Vysvětlit", "Vysvětli vybraný text."],
                ["Opravit", "Oprav pravopis a interpunkci vybraného textu."],
                ["Vlastní instrukce", ""],
              ] as const
            ).map(([label, instruction]) => (
              <button
                key={label}
                onClick={() => {
                  const request =
                    instruction || prompt("Pokyn pro vybraný text");
                  if (request)
                    documentAction?.(
                      s.slice(selection.from, selection.to),
                      selection.from,
                      request,
                      label === "Vysvětlit",
                    );
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      {slides ? (
        <Slides a={a} edit={edit} attach={attach} />
      ) : rich ? (
        <article
          aria-label="Vizuální koncept"
          onInput={(e) => {
            const text = converter.current!.turndown(e.currentTarget.innerHTML);
            edit({ richDraft: { base: draft?.base ?? s, text } });
          }}
          onClick={(e) => {
            if ((e.target as Element).closest("a")) e.preventDefault();
          }}
          ref={richEl}
          contentEditable
          suppressContentEditableWarning
          onDrop={(e) => e.preventDefault()}
          onPaste={(e) => {
            e.preventDefault();
            document.execCommand(
              "insertText",
              false,
              e.clipboardData.getData("text/plain"),
            );
          }}
        >
          {initialMarkup}
        </article>
      ) : view ? (
        <article>
          <MD text={s} />
        </article>
      ) : (
        <textarea
          ref={ref}
          className="paper"
          placeholder="Piš v Markdownu…"
          value={s}
          onSelect={(e) =>
            setSelection({
              from: e.currentTarget.selectionStart,
              to: e.currentTarget.selectionEnd,
            })
          }
          onChange={(e) => {
            setSelection(undefined);
            edit({ text: e.target.value });
          }}
        />
      )}
    </>
  );
}
export function graph(
  a: Item,
  sheet = Object.keys(a.data.sheets)[0],
  range = "A1:B5",
) {
  const g = create("Grafy", "Nový graf");
  g.data.graph = {
    source: a.id,
    sheet,
    range,
    type: "bar",
    color: "#5564ef",
    legend: true,
    x: "",
    y: "",
  };
  return g;
}
export function Sheet({ a, edit, add, attach }: Props) {
  const d = a.data,
    [key, K] = useState(""),
    sheet = d.sheets[key] ? key : Object.keys(d.sheets)[0],
    rows = d.sheets[sheet],
    calc = engine(rows),
    [start, S] = useState("A1"),
    [end, E] = useState("A1"),
    [filter, F] = useState(""),
    [focus, H] = useState("");
  const range = start + ":" + end,
    [l, t, r, b] = bounds(range),
    [x, y] = point(start),
    h = Math.max(16, rows.length),
    w = Math.max(6, ...rows.map((v) => v.length)),
    raw = rows[y]?.[x] || "";
  function update(v: string[][], bulk = false) {
    edit({ sheets: { ...d.sheets, [sheet]: v } }, bulk);
  }
  function paste(arr: string[][], cx = x, cy = y) {
    const data = structuredClone(rows);
    if (arr.length + cy > 500 || arr.some((v) => v.length + cx > 26))
      return notify("Maximum Z500");
    arr.forEach((v, j) => {
      while (data.length <= cy + j) data.push([]);
      const row = data[cy + j];
      while (row.length < cx) row.push("");
      v.forEach((s, i) => (row[cx + i] = s));
    });
    update(data, arr.length > 1 || arr[0]?.length > 1);
  }
  const list = (n: number) => Array.from({ length: n }, (_, i) => i),
    selected = () =>
      list(b - t + 1).map((j) =>
        list(r - l + 1).map((i) => rows[t + j]?.[l + i] || ""),
      ),
    addresses = () =>
      selected().flatMap((v, j) =>
        v.map((_, i) => sheet + "!" + letter(l + i) + (t + j + 1)),
      );
  return (
    <>
      <div className="bar">
        {Object.keys(d.sheets).map((k) => (
          <button
            key={k}
            className={sheet === k ? "accent" : ""}
            onClick={() => K(k)}
          >
            {k}
          </button>
        ))}
        <button
          onClick={() => {
            const n = prompt(
              "Název listu",
              "List" + (Object.keys(d.sheets).length + 1),
            );
            if (n && /^[\p{L}\d _-]{1,31}$/u.test(n) && !(n in d.sheets)) {
              edit({ sheets: { ...d.sheets, [n]: [[""]] } });
              K(n);
            }
          }}
        >
          + List
        </button>
        <button
          onClick={() => {
            const flag = sheet + "!negative";
            edit({
              bold: d.bold.includes(flag)
                ? d.bold.filter((v) => v !== flag)
                : [...d.bold, flag],
            });
          }}
        >
          Zvýraznit záporné
        </button>
        <button onClick={() => paste([[""]], 0, h)}>+ Řádek</button>
        <button onClick={() => paste([[""]], w, 0)}>+ Sloupec</button>
        <button
          onClick={() => {
            const region = new Set(addresses());
            edit({
              bold: d.bold.includes(addresses()[0])
                ? d.bold.filter((k) => !region.has(k))
                : [...new Set([...d.bold, ...region])],
            });
          }}
        >
          B
        </button>
        <button
          onClick={() =>
            update(
              [...rows].sort((a, b) =>
                (a[x] || "").localeCompare(b[x] || "", "cs", { numeric: true }),
              ),
              true,
            )
          }
        >
          A–Z
        </button>
        <input
          placeholder="Filtr"
          value={filter}
          onChange={(e) => F(e.target.value)}
        />
        <button onClick={() => add(graph(a, sheet, range))}>
          Vytvořit graf
        </button>
        <button
          onClick={() =>
            attach(JSON.stringify({ sheet, range, rows: selected() }))
          }
        >
          Do kontextu
        </button>
        {["xlsx", "csv"].map((e) => (
          <button key={e} onClick={() => attempt(() => save(a, e, sheet))}>
            {e.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="row">
        {range} ƒx{" "}
        <input
          className="grow"
          value={raw}
          onChange={(e) => paste([[e.target.value]])}
        />
      </div>
      <div className="scroll">
        <table className="grid">
          <thead>
            <tr>
              <th />
              {list(w).map((i) => (
                <th key={i}>{letter(i)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list(h).map((j) =>
              filter && !rows[j]?.join(" ").includes(filter) ? null : (
                <tr key={j}>
                  <th>{j + 1}</th>
                  {list(w).map((i) => {
                    const k = letter(i) + (j + 1),
                      on = i >= l && i <= r && j >= t && j <= b;
                    return (
                      <td key={k}>
                        <input
                          aria-label={k}
                          className={on ? "chosen" : ""}
                          style={{
                            color:
                              d.bold.includes(sheet + "!negative") &&
                              Number(calc(k)) < 0
                                ? "#d84850"
                                : undefined,
                            fontWeight: d.bold.includes(sheet + "!" + k)
                              ? 700
                              : 400,
                          }}
                          value={focus === k ? rows[j]?.[i] || "" : calc(k)}
                          onMouseDown={(e) => {
                            if (e.shiftKey) {
                              e.preventDefault();
                              E(k);
                            } else {
                              S(k);
                              E(k);
                            }
                          }}
                          onMouseEnter={(e) => {
                            if (e.buttons === 1) E(k);
                          }}
                          onFocus={(e) => {
                            H(k);
                            S(k);
                            E(k);
                            e.target.select();
                          }}
                          onBlur={() => H("")}
                          onChange={(e) => paste([[e.target.value]], i, j)}
                          onCopy={(e) => {
                            e.preventDefault();
                            e.clipboardData.setData(
                              "text/plain",
                              selected()
                                .map((v) => v.join("\t"))
                                .join("\n"),
                            );
                          }}
                          onPaste={(e) => {
                            e.preventDefault();
                            paste(
                              e.clipboardData
                                .getData("text")
                                .replace(/\r/g, "")
                                .replace(/\n$/, "")
                                .split("\n")
                                .map((s) => s.split("\t")),
                              l,
                              t,
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Delete") {
                              e.preventDefault();
                              paste(
                                selected().map((v) => v.map(() => "")),
                                l,
                                t,
                              );
                            }
                            if (e.key === "Enter") e.currentTarget.blur();
                          }}
                        />
                      </td>
                    );
                  })}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <small>
        Oblast vybereš tažením nebo Shift + kliknutí. První řádek grafu obsahuje
        názvy řad.
      </small>
    </>
  );
}
export function Plot({ a, edit, items }: Props) {
  const g = a.data.graph!,
    canvas = useRef<HTMLCanvasElement>(null),
    src = items.find((v) => v.id === g.source),
    rows = src?.data.sheets[g.sheet];
  function set(v: Partial<Graph>) {
    edit({ graph: { ...g, ...v } });
  }
  useEffect(() => {
    if (!rows) return;
    const calc = engine(rows),
      [l, t, r, b] = bounds(g.range),
      labels = Array.from({ length: b - t }, (_, i) =>
        calc(letter(l) + (t + i + 2)),
      ),
      colors = [g.color, "#f29845", "#21b18a", "#dc5685", "#61acf4"];
    const c = new Chart(canvas.current!, {
      type: g.type,
      data: {
        labels,
        datasets: Array.from({ length: r - l }, (_, j) => {
          const col = letter(l + j + 1);
          return {
            label: String(calc(col + (t + 1))),
            data: labels.map((v, i) => {
              const raw = calc(col + (t + i + 2));
              const y = raw === "" || !Number.isFinite(+raw) ? NaN : +raw;
              return g.type === "scatter" ? { x: +v, y } : y;
            }),
            borderColor: colors[j % 5],
            backgroundColor: g.type === "pie" ? colors : colors[j % 5],
          };
        }),
      },
      options: {
        animation: false,
        plugins: { legend: { display: g.legend } },
        scales:
          g.type === "pie"
            ? {}
            : {
                x: { title: { display: true, text: g.x } },
                y: { title: { display: true, text: g.y } },
              },
      },
    });
    return () => c.destroy();
  }, [rows, g]);
  return (
    <>
      <div className="bar">
        <select
          value={g.type}
          onChange={(e) => set({ type: e.target.value as Graph["type"] })}
        >
          {["Sloupcový", "Spojnicový", "Výsečový", "Bodový"].map((v, i) => (
            <option key={v} value={["bar", "line", "pie", "scatter"][i]}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={g.source}
          onChange={(e) =>
            set({
              source: e.target.value,
              sheet: Object.keys(
                items.find((v) => v.id === e.target.value)!.data.sheets,
              )[0],
            })
          }
        >
          {items
            .filter((i) => i.kind === "Tabulky")
            .map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
        </select>
        <select
          value={g.sheet}
          onChange={(e) => set({ sheet: e.target.value })}
        >
          {Object.keys(src?.data.sheets || {}).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <input
          key={g.range}
          defaultValue={g.range}
          onBlur={(e) => {
            const range = e.target.value.toUpperCase();
            if (
              /^[A-Z][1-9]\d{0,2}:[A-Z][1-9]\d{0,2}$/.test(range) &&
              bounds(range)[3] < 500
            )
              set({ range });
            else e.target.value = g.range;
          }}
        />
        <input
          placeholder="Osa X"
          value={g.x}
          onChange={(e) => set({ x: e.target.value })}
        />
        <input
          placeholder="Osa Y"
          value={g.y}
          onChange={(e) => set({ y: e.target.value })}
        />
        <input
          type="color"
          value={g.color}
          onChange={(e) => set({ color: e.target.value })}
        />
        <button onClick={() => set({ legend: !g.legend })}>Legenda</button>
        <button
          onClick={() => {
            const el = document.createElement("a");
            el.download = a.name + ".png";
            el.href = canvas.current!.toDataURL();
            el.click();
          }}
        >
          PNG
        </button>
      </div>
      <h2>{a.name}</h2>
      {(!rows || bounds(g.range)[2] === bounds(g.range)[0]) && (
        <p>Vyber oblast alespoň dvou sloupců včetně hlavičky.</p>
      )}
      <div>
        <canvas ref={canvas} />
      </div>
    </>
  );
}
function Tree({
  paths,
  select,
  prefix = "",
}: {
  paths: string[];
  select: (key: string) => void;
  prefix?: string;
}) {
  const folders = new Set(
    paths
      .map((v) => v.slice(prefix.length).split("/"))
      .filter((v) => v.length > 1)
      .map((v) => prefix + v[0] + "/"),
  );
  return (
    <div style={{ paddingLeft: 12 }}>
      {[...folders].map((folder) => (
        <details open key={folder}>
          <summary>{folder.slice(prefix.length)}</summary>
          <Tree
            paths={paths.filter((v) => v.startsWith(folder))}
            prefix={folder}
            select={select}
          />
        </details>
      ))}
      {paths
        .filter((v) => !v.slice(prefix.length).includes("/"))
        .map((v) => (
          <button key={v} onClick={() => select(v)}>
            {v.slice(prefix.length)}
          </button>
        ))}
    </div>
  );
}
function preview(
  files: Record<string, string>,
  compiled?: { css: string; js: string },
) {
  const entry =
    Object.keys(files).find((k) => /(^|\/)index.html$/.test(k)) ||
    Object.keys(files).find((k) => k.endsWith(".html")) ||
    "";
  const base = entry.slice(0, entry.lastIndexOf("/") + 1);
  const header = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; form-action 'none'; base-uri 'none'; frame-src 'none'; connect-src 'none'"><script>(()=>{
let picking=false, hover;
const clearHover=()=>{if(hover){hover[0].style.outline=hover[1];hover=null}};
addEventListener('message',e=>{if(e.source===parent&&typeof e.data?.pickElement==="boolean"){picking=e.data.pickElement;if(!picking)clearHover()}});
addEventListener("pointerover",e=>{
 if(!picking||!(e.target instanceof HTMLElement))return;
 clearHover();
 hover=[e.target,e.target.style.outline];e.target.style.outline="2px solid #7357ff"
},true);
addEventListener("pointerout",clearHover,true);
addEventListener("click",e=>{
 if(!picking||!(e.target instanceof Element))return;
 e.preventDefault();e.stopImmediatePropagation();picking=false;clearHover();
 const el=e.target;
 const rect=el.getBoundingClientRect();
 const styles=getComputedStyle(el);
 const style=["color","background-color","font-size","display","padding","text-align"].map(k=>k+": "+styles.getPropertyValue(k)).join(", ");
 parent.postMessage({kind:"visual-v1",tag:el.tagName.slice(0,40),outer:el.outerHTML.slice(0,1200),width:Math.round(rect.width),height:Math.round(rect.height),style:style.slice(0,350)},'*')
},true)
addEventListener('error',e=>{if(e.target instanceof HTMLElement)parent.postMessage({log:"Chyba zdroje "+e.target.tagName},'*')},true)
// Isolated, volatile content only. Never read or proxy parent storage.
const memory=new Map();
Object.defineProperty(window,"localStorage",{value:Object.freeze({
 get length(){return memory.size},key(i){return [...memory.keys()][i]??null},
 getItem(k){return memory.get(String(k))??null},setItem(k,v){memory.set(String(k),String(v))},
 removeItem(k){memory.delete(String(k))},clear(){memory.clear()}
})});
// Deliver a DOM event only. Native form navigation stays disallowed.
addEventListener("click",event=>{
 const button=event.target.closest("button,input");
 if(!button?.form||button.type!=="submit"||event.defaultPrevented)return;
 event.preventDefault();
 if(button.form.reportValidity())button.form.dispatchEvent(new SubmitEvent("submit",{bubbles:true,cancelable:true,submitter:button}))
});
const deskUrls=new Map();
const makeURL=URL.createObjectURL.bind(URL);
URL.createObjectURL=b=>{
 const url=makeURL(b);
 if(b instanceof Blob&&b.size<=1000000){
 if(deskUrls.size>=4)deskUrls.delete(deskUrls.keys().next().value);
 deskUrls.set(url,b)}
 return url
};
const requestExport=a=>{
 const b=deskUrls.get(a.href);
 if(b&&/\\.(csv|json)$/i.test(a.download))b.text().then(text=>parent.postMessage({exportText:text,ext:a.download.split('.').pop().toLowerCase()},'*'))
};
HTMLAnchorElement.prototype.click=function(){requestExport(this)};
const emitDesk=(...a)=>parent.postMessage({log:a.map(String).join(' ').slice(0,800)},'*');console.log=emitDesk;console.warn=console.error=(...a)=>emitDesk('Chyba:',...a);onerror=(m,u,l,c)=>emitDesk('Chyba:',m,'pozice',l,c);onunhandledrejection=e=>emitDesk('Chyba Promise:',e.reason);addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;e.preventDefault();requestExport(a)},true)})();</script>`;
  if (compiled) {
    // The output belongs only to the opaque preview frame.
    const style = compiled.css.replace(/<\/style/gi, "<\\/style");
    const js = compiled.js.replace(/<\/script/gi, "<\\/script");
    const template =
      files[entry]?.replace(/<script\b[^>]*>[^]*?<\/script>/gi, "") ||
      '<main id="root"></main>';
    return (
      header +
      "<style>" +
      style +
      "</style>" +
      template +
      "<script>" +
      js +
      "</script>"
    );
  }
  let page =
    files[entry] ||
    "<p>Náhled vyžaduje HTML. Backend a kompilace nejsou podporovány.</p>";
  for (const [path, v] of Object.entries(files)) {
    if (!path.startsWith(base)) continue;
    const k = path.slice(base.length);
    if (k.endsWith(".css")) {
      const style = "<style>" + v + "</style>";
      if (page.includes(k))
        page = page.replace(/<link[^>]+>/gi, (m) =>
          m.includes(k) ? style : m,
        );
      else if (k === "style.css") page = style + page;
    }
    if (k.endsWith(".js")) {
      const script = "<script>" + v + "</script>";
      if (page.includes(k))
        page = page.replace(/<script[^>]+src=[^>]+>\s*<\/script>/gi, (m) =>
          m.includes(k) ? script : m,
        );
      else if (k === "script.js") page += script;
    }
  }
  return header + page;
}
export function Code({ a, edit, attach, inspect, dark }: Props) {
  const [visual, picking] = useState(false),
    [picked, choose] = useState(""),
    [debug, debugSet] = useState(false);
  const findings = useMemo(() => problems(a.data.files), [a.data.files]);
  const [dimensions, measure] = useState<{
    width: number;
    height: number;
    style: string;
  }>();
  const [bundle, setBundle] = useState<{
    files: Record<string, string>;
    html?: string;
    error?: string;
  }>();

  const [pendingExport, setExport] = useState<{ ext: string; text: string }>();
  const selection = useRef(""),
    files = a.data.files,
    keys = Object.keys(files).sort(),
    [path, P] = useState(""),
    file = keys.includes(path)
      ? path
      : keys.find((k) => k.endsWith("index.html")) || keys[0],
    [mode, M] = useState("Kód"),
    [log, L] = useState<string[]>([]),
    [src, U] = useState(() => preview(files)),
    [width, W] = useState("100%"),
    [restart, R] = useState(0),
    frame = useRef<HTMLIFrameElement>(null),
    [q, Q] = useState(""),
    [big, setBig] = useState(false);
  useEffect(() => {
    if (!big) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setBig(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [big]);
  // Opening the sandbox must not first render an empty or stale document.
  // Debounce only live typing in split view.
  const entry = scriptEntry(files);
  useEffect(() => {
    if (!entry || mode === "Kód") return;
    let active = true;
    const timer = setTimeout(() => {
      void compilePreview(files, entry).then(
        (output) => {
          if (active) setBundle({ files, html: preview(files, output) });
        },
        (error) => {
          if (active)
            setBundle({
              files,
              error: String(error.message || error).slice(0, 3000),
            });
        },
      );
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [files, entry, mode, restart]);
  const plainSource = useMemo(
    () => (mode === "Náhled" && !entry ? preview(files) : src),
    [mode, files, src, entry],
  );
  const currentSource = entry ? bundle?.html : plainSource;
  useEffect(() => {
    setExport(undefined);
    L([]);
    choose("");
    picking(false);
    if (mode !== "Rozdělit" || entry) return;
    const t = setTimeout(() => U(preview(files)), 350);
    return () => clearTimeout(t);
  }, [files, mode, entry]);
  useEffect(() => {
    function receive(e: MessageEvent) {
      if (
        !frame.current ||
        e.source !== frame.current.contentWindow ||
        e.origin !== "null"
      )
        return;
      if (
        visual &&
        e.data?.kind === "visual-v1" &&
        typeof e.data.tag === "string" &&
        /^[a-z0-9-]{1,40}$/i.test(e.data.tag) &&
        typeof e.data.outer === "string" &&
        e.data.outer.length <= 1200
      ) {
        choose(e.data.outer);
        const { width, height, style } = e.data;
        measure(
          Number.isFinite(width) &&
            Number.isFinite(height) &&
            width >= 0 &&
            height >= 0 &&
            width < 100000 &&
            height < 100000 &&
            typeof style === "string" &&
            style.length <= 350
            ? { width, height, style }
            : undefined,
        );
        picking(false);
      }

      if (
        frame.current &&
        e.source === frame.current.contentWindow &&
        typeof e.data?.exportText === "string" &&
        e.data.exportText.length <= 1000000 &&
        ["csv", "json"].includes(e.data.ext)
      )
        setExport({ ext: e.data.ext, text: e.data.exportText });
      if (
        e.source === frame.current?.contentWindow &&
        typeof e.data?.log === "string"
      )
        L((v) => v.slice(-49).concat(e.data.log.slice(0, 800)));
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [visual]);
  const issues = [
    ...findings.filter(
      (issue) =>
        !entry || !issue.detail.startsWith("Chybí nebo je blokován zdroj"),
    ),
    ...(entry && bundle?.files === files && bundle.error
      ? [{ path: entry, detail: bundle.error }]
      : []),
    ...log
      .filter((x) => x.startsWith("Chyba"))
      .map((detail) => ({
        detail,
        path: keys.find((k) => k.endsWith(".js")) || file,
      })),
  ];
  function change(rename = false, folder = false) {
    let n = prompt("Cesta v projektu", rename ? file : folder ? "src" : "");
    if (!n) return;
    if (folder) n += "/README.md";
    if (!safePath(n) || n in files)
      return notify("Neplatná nebo existující cesta");
    const v = { ...files, [n]: rename ? files[file] : "" };
    if (rename) delete v[file];
    edit({ files: v });
    P(n);
  }
  return (
    <>
      <div className="bar">
        {["Kód", "Rozdělit", "Náhled"].map((k) => (
          <button
            key={k}
            className={mode === k ? "accent" : ""}
            onClick={() => {
              if (k === "Rozdělit") U(preview(files));
              M(k);
            }}
          >
            {k}
          </button>
        ))}
        <button onClick={() => debugSet(!debug)}>
          Problémy ({issues.length})
        </button>
        {mode !== "Náhled" && (
          <button
            onClick={() =>
              attempt(async () => {
                const before = files[file],
                  after = await pretty(file, before);
                if (
                  a.data.files[file] === before &&
                  confirm("Formátovat " + file + "?")
                )
                  edit({ files: { ...a.data.files, [file]: after } });
              })
            }
          >
            Formátovat
          </button>
        )}
        <button onClick={() => change()}>+ Soubor</button>
        <button onClick={() => change(false, true)}>+ Složka</button>
        <button disabled={!file} onClick={() => change(true)}>
          Přejmenovat
        </button>
        <button
          disabled={keys.length <= 1}
          onClick={() => {
            if (confirm("Smazat " + file + "?")) {
              const v = { ...files };
              delete v[file];
              edit({ files: v });
            }
          }}
        >
          Smazat
        </button>
        <button onClick={() => attempt(() => save(a, "zip"))}>ZIP</button>
      </div>
      {debug && (
        <div className="issues scroll">
          <small>
            Kontrola syntaxe, cest a běhu. React, JSX a TypeScript se sestavují
            v prohlížeči s lokálními soubory a vestavěným Reactem. Typovou
            kontrolu a backend spusť ve vlastním prostředí.
          </small>
          {issues.map(({ detail, path }, i) => (
            <div key={i}>
              <button
                onClick={() => {
                  P(path);
                  M("Kód");
                }}
              >
                {path}
              </button>{" "}
              {detail}
              <button
                onClick={() =>
                  inspect?.("Vysvětli chybu: " + detail, [path], "ASK")
                }
              >
                Vysvětlit
              </button>
              <button
                onClick={() =>
                  inspect?.("Navrhni opravu chyby: " + detail, [path], "DEBUG")
                }
              >
                Navrhnout opravu
              </button>
              <button
                title="Po potvrzení odešle jeden požadavek. Změnu schválíš v porovnání."
                onClick={() =>
                  inspect?.(
                    "Navrhni opravu chyby: " + detail,
                    [path],
                    "DEBUG",
                    true,
                  )
                }
              >
                Auto Debug · 1 pokus
              </button>
            </div>
          ))}
          {!issues.length && <p>Kontrola zatím nic nenašla.</p>}
          <button
            onClick={() => {
              L([]);
              R(restart + 1);
              M("Náhled");
            }}
          >
            Zopakovat kontrolu
          </button>
        </div>
      )}
      {mode !== "Náhled" && (
        <>
          <div className="bar">
            <input
              placeholder="Hledat v kódu"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
            <details>
              <summary>Strom souborů</summary>
              {q && (
                <button
                  onClick={() => {
                    const val = prompt("Nahradit všechny výskyty v projektu");
                    if (val != null && confirm("Provést hromadnou změnu?"))
                      edit({
                        files: Object.fromEntries(
                          keys.map((k) => [
                            k,
                            files[k].replaceAll(q, () => val),
                          ]),
                        ),
                      });
                  }}
                >
                  Nahradit vše
                </button>
              )}
              <div className="paths">
                <Tree
                  paths={keys.filter(
                    (k) => k.includes(q) || files[k].includes(q),
                  )}
                  select={P}
                />
              </div>
            </details>
            {keys
              .filter((k) => k.includes(q) || files[k].includes(q))
              .slice(0, 10)
              .map((k) => (
                <button
                  key={k}
                  className={k === file ? "accent" : ""}
                  onClick={() => P(k)}
                >
                  {k}
                </button>
              ))}
            <button disabled={!file} onClick={() => attach(files[file], file)}>
              Do kontextu
            </button>
          </div>
          <div className="grow scroll">
            <CM
              key={file}
              value={files[file]}
              theme={dark ? "dark" : "light"}
              extensions={[
                file?.endsWith("html")
                  ? html()
                  : file?.endsWith("css")
                    ? css()
                    : javascript({ jsx: true, typescript: true }),
              ]}
              onChange={(v) => edit({ files: { ...files, [file]: v } })}
              onUpdate={(u) => {
                if (u.selectionSet && !u.state.selection.main.empty) {
                  const { from, to } = u.state.selection.main;
                  selection.current = u.state.sliceDoc(from, to);
                }
              }}
            />
          </div>
          <button
            onClick={() => {
              if (selection.current && files[file]?.includes(selection.current))
                attach(selection.current, file);
              else notify("Označ kód");
            }}
          >
            Připojit výběr
          </button>
        </>
      )}
      {mode !== "Kód" && (
        <>
          <div className="bar">
            <select
              aria-label="Šířka náhledu"
              value={width}
              onChange={(e) => W(e.target.value)}
            >
              <option value="100%">Počítač</option>
              <option value="768px">Tablet</option>
              <option value="375px">Mobil</option>
            </select>
            <button
              title="Zobrazit živý náhled přes celé okno (zavřete tlačítkem nebo klávesou Esc mimo náhled)"
              onClick={() => setBig(true)}
            >
              Maximalizovat náhled
            </button>
            <button
              onClick={() => {
                R(restart + 1);
                L([]);
              }}
            >
              Restart
            </button>
            <button
              className={visual ? "accent" : ""}
              aria-pressed={visual}
              onClick={() => {
                choose("");
                picking(!visual);
                frame.current?.contentWindow?.postMessage(
                  { pickElement: !visual },
                  "*",
                );
              }}
            >
              {visual ? "Klikni na prvek…" : "Vybrat prvek"}
            </button>
            <small>Paměť náhledu se při restartu vymaže</small>
          </div>
          <div className="grow scroll">
            {picked && (
              <div className="issues">
                <code>{picked.slice(0, 220)}</code>
                {dimensions && (
                  <small>
                    {dimensions.width} × {dimensions.height} px ·{" "}
                    {dimensions.style}
                  </small>
                )}
                <button
                  onClick={() => {
                    const tag = picked.split(">")[0],
                      id = picked.match(/id="([^"]+)"/)?.[1];
                    const relevant = keys.filter(
                      (k) =>
                        files[k].includes(tag) ||
                        (id && files[k].includes(id)) ||
                        k.endsWith(".css"),
                    );
                    inspect?.(
                      "Vybraný prvek (data): " +
                        picked +
                        (dimensions
                          ? "\nVypočtené styly (data): " + dimensions.style
                          : "") +
                        "\nPožadovaná změna: ",
                      [
                        ...new Set([
                          keys.find((k) => k.endsWith("index.html")) || file,
                          ...relevant,
                        ]),
                      ].slice(0, 4),
                      "EDIT",
                    );
                  }}
                >
                  Předat výběr AI
                </button>
              </div>
            )}
            {entry && bundle?.files === files && bundle.error ? (
              <p role="alert">
                Sestavení selhalo. Podrobnosti jsou v panelu Problémy.
              </p>
            ) : currentSource ? (
              <div className={big ? "previewBig" : "previewSlot"}>
                {big && (
                  <div className="bar">
                    <strong>Živý náhled</strong>
                    <select
                      aria-label="Šířka náhledu (maximalizováno)"
                      value={width}
                      onChange={(e) => W(e.target.value)}
                    >
                      <option value="100%">Počítač</option>
                      <option value="768px">Tablet</option>
                      <option value="375px">Mobil</option>
                    </select>
                    <button onClick={() => setBig(false)}>
                      Zavřít maximalizaci
                    </button>
                  </div>
                )}
                <Sandbox
                  key={restart}
                  frame={frame}
                  width={width}
                  source={currentSource}
                  visual={visual}
                />
              </div>
            ) : (
              <p role="status">Sestavuji náhled…</p>
            )}
          </div>
          {pendingExport && (
            <div className="row">
              <button
                onClick={() => {
                  download("export." + pendingExport.ext, pendingExport.text);
                  setExport(undefined);
                }}
              >
                Stáhnout {pendingExport.ext.toUpperCase()} z náhledu
              </button>
              <button onClick={() => setExport(undefined)}>Zrušit</button>
            </div>
          )}
          <details>
            <summary>Konzole ({log.length})</summary>
            <pre>{log.join("\n")}</pre>
          </details>
        </>
      )}
    </>
  );
}

// A cross-origin frame may finish loading before the compositor routes input
// to it. Keep the surface mounted and painted while showing a short input guard.
function Sandbox({
  frame,
  width,
  source,
  visual,
}: {
  frame: React.RefObject<HTMLIFrameElement | null>;
  width: string;
  source: string;
  visual: boolean;
}) {
  const [ready, setReady] = useState<string>();
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const loading = ready !== source;
  return (
    <div className="frameStage">
      <iframe
        onLoad={(e) => {
          const mounted = e.currentTarget;
          mounted.contentWindow?.postMessage({ pickElement: visual }, "*");
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => {
            requestAnimationFrame(() => {
              if (frame.current === mounted && mounted.srcdoc === source)
                setReady(source);
            });
          }, 250);
        }}
        title="Živý náhled"
        aria-busy={loading}
        ref={frame}
        style={{ width }}
        sandbox="allow-scripts"
        srcDoc={source}
      />
      {loading && (
        <div className="frameLoading" role="status">
          Načítám náhled…
        </div>
      )}
    </div>
  );
}
