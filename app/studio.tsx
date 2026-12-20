import { useActionDialog } from "./action-dialog";
import Benchmarks from "./benchmark";
import { cyclicDependency } from "../agent";
import { Research, Deploy } from "./services";
import { useState, useMemo } from "react";
import { api, download, attempt, notify } from "../client";
import { type Project, type State, type Item, create, fresh } from "../core";
import {
  contents,
  restore,
  snapshot,
  modes,
  rules,
  indexItems,
  enqueue,
  record,
  type Job,
  type Usage,
} from "../studio";
import { Diff } from "./editors";
export const pages = [
  "Agent Studio",
  "Poskytovatelé AI",
  "Spotřeba AI",
  "Znalosti",
  "Body obnovy",
  "Asistenti",
  "Knihovna promptů",
  "Průzkum",
  "Nasazení",
  "Testy modelů",
];
type Props = {
  p: Project;
  s: State;
  view: string;
  providers: { name: string; enabled: boolean; env: string }[];
  commit: () => void;
  show: (v?: string) => void;
  open: (id: string) => void;
  attach: (t: string, path: string | undefined, item: Item) => void;
  context: string[];
  busy: boolean;
  running?: string;
  start: (job: Job) => void;
  stop: () => void;
  add: (i: Item) => void;
  select: (provider: string, model: string) => void;
};
export function UsagePanel({ p, s, commit }: Props) {
  const [days, D] = useState(7),
    [group, G] = useState("Model");
  const u = p.studio,
    logs = s.projects.flatMap((proj) =>
      proj.studio.usage
        .filter((r) => r.time > Date.now() - days * 86400000)
        .map((r) => ({
          ...r,
          Projekt: proj.name,
          Model: r.actualModel ? r.model + " → " + r.actualModel : r.model,
          Poskytovatel: r.provider,
        })),
    );
  const sum = (rows: Usage[], k: "input" | "output" | "cost" | "estimate") =>
    rows.some((r) => r[k] != null)
      ? rows
          .reduce((n, r) => n + (r[k] ?? 0), 0)
          .toFixed(k === "cost" || k === "estimate" ? 5 : 0) +
        (rows.some((r) => r[k] == null) ? " *" : "")
      : "—";
  function stats(rows: typeof logs) {
    const n = rows.length,
      ok = rows.filter((v) => v.ok).length;
    return (
      <>
        <b>
          {n} požadavků ·{" "}
          {n ? Math.round((ok / n) * 100) + " % úspěšnost" : "bez dat"}
        </b>
        <p>
          {n - ok} přerušení nebo chyb · průměr{" "}
          {n
            ? (rows.reduce((a, b) => a + b.ms, 0) / n / 1000).toFixed(2) + " s"
            : "—"}
        </p>
        {rows.some((v) => v.outcome) && (
          <p>
            {rows.filter((v) => v.outcome === "validated").length} platných
            návrhů · {rows.filter((v) => v.outcome === "rejected").length}{" "}
            odmítnutých validací · {rows.filter((v) => v.http === 429).length}{" "}
            omezení kvóty · {rows.filter((v) => v.http === 503).length} výpadků
            503
          </p>
        )}
        <p>
          Tokeny {sum(rows, "input")} vstup / {sum(rows, "output")} výstup
          <br />
          Cena USD {sum(rows, "cost")} · odhad USD {sum(rows, "estimate")}
        </p>
      </>
    );
  }
  return (
    <>
      <div className="bar">
        <select value={days} onChange={(e) => D(+e.target.value)}>
          {[1, 7, 30].map((d) => (
            <option key={d} value={d}>
              Posledních {d * 24} h
            </option>
          ))}
        </select>
        <select value={group} onChange={(e) => G(e.target.value)}>
          {["Model", "Poskytovatel", "Projekt"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      {stats(logs)}
      <small>Od verze 1.2 · — neznámé · * částečná data</small>
      <h3>Denní limity · {p.name}</h3>
      {(["limit", "budget"] as const).map((k) => (
        <label key={k}>
          {k === "limit"
            ? "Počet požadavků"
            : "USD · při limitu blokovat i neznámou cenu"}
          <input
            type="number"
            min={0}
            step="any"
            value={u[k]}
            onChange={(e) => {
              u[k] = Math.max(0, +e.target.value);
              commit();
            }}
          />
        </label>
      ))}
      <small>
        0 vypíná limit. Kontrola probíhá lokálně před požadavkem. Platbu omez
        také u poskytovatele.
      </small>
      {Object.entries(Object.groupBy(logs, (r) => r[group as "Projekt"])).map(
        ([key, rows]) => (
          <article key={key}>
            <h3>{key}</h3>
            {stats(rows!)}
            <small>
              Zbývající kvóta ·{" "}
              {group === "Projekt"
                ? "neznámá"
                : rows?.sort((a, b) => b.time - a.time)[0]?.remaining ||
                  "neznámá"}
            </small>
          </article>
        ),
      )}
    </>
  );
}
function Points({ p, commit, open }: Props) {
  const ask = useActionDialog();
  const [other, O] = useState("");
  return (
    <>
      <button
        className="primary"
        onClick={async () => {
          const n = await ask({
            title: "Název bodu",
            initial: "Ruční záloha",
            accept: "Vytvořit",
          });
          if (n) {
            snapshot(p, n);
            commit();
          }
        }}
      >
        Vytvořit bod obnovy
      </button>
      <p>
        Body obsahují pracovní soubory projektu. Chaty a fronta se při obnovení
        zachovají.
      </p>
      <select onChange={(e) => O(e.target.value)} value={other}>
        <option value="">Porovnat s aktuálním stavem</option>
        {p.points.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </select>
      {p.points.map((v) => {
        const load = async (id?: string, path?: string) => {
          if (
            (await ask({
              title: "Obnovit výběr",
              detail: "Současná verze se nejprve uloží do bodu obnovy.",
              accept: "Obnovit",
            })) !== null
          ) {
            restore(p, v.id, id, path);
            commit();
            open(id || "");
          }
        };
        const saved = contents(p, v.id),
          current = other ? contents(p, other) : p.items;
        return (
          <details key={v.id}>
            <summary>
              {v.name} · {new Date(v.time).toLocaleString("cs")}
            </summary>
            <button
              onClick={async () => {
                const name = await ask({
                  title: "Název bodu",
                  initial: v.name,
                  accept: "Přejmenovat",
                });
                if (name) {
                  v.name = name;
                  commit();
                }
              }}
            >
              Přejmenovat
            </button>
            <button
              onClick={() =>
                download(
                  "checkpoint.json",
                  JSON.stringify({ name: v.name, items: saved }),
                )
              }
            >
              Export JSON
            </button>
            <button onClick={() => load()}>Obnovit projekt</button>
            {saved.map((i) => (
              <article key={i.id}>
                <b>{i.name}</b>
                <button onClick={() => load(i.id)}>Obnovit položku</button>
                {i.kind === "Aplikace" &&
                  Object.keys(i.data.files).map((path) => (
                    <button key={path} onClick={() => load(i.id, path)}>
                      Obnovit {path}
                    </button>
                  ))}
                <Diff
                  before={JSON.stringify(i.data, null, 2)}
                  after={JSON.stringify(
                    current.find((c) => c.id === i.id)?.data || {},
                    null,
                    2,
                  )}
                />
              </article>
            ))}
            {current
              .filter((i) => !saved.some((x) => x.id === i.id))
              .map((i) => (
                <p key={i.id}>Mimo tento bod · {i.name}</p>
              ))}
          </details>
        );
      })}
    </>
  );
}
function Agent({
  p,
  commit,
  context,
  busy,
  running,
  start,
  stop,
  show,
}: Props) {
  const [draft, set] = useState("");
  const u = p.studio;
  return (
    <>
      <p>
        Fronta projektu {p.name} pracuje v otevřené kartě. Po obnovení můžeš
        pokračovat od posledního zápisu.
      </p>
      <details>
        <summary>Pravidla běhu</summary>
        <fieldset disabled={busy || !!running}>
          <label>
            <input
              type="checkbox"
              checked={u.execution.auto}
              onChange={(e) => {
                u.execution.auto = e.target.checked;
                commit();
              }}
            />{" "}
            Automaticky pokračovat
          </label>
          <label>
            <input
              type="checkbox"
              checked={u.execution.write}
              onChange={(e) => {
                u.execution.write = e.target.checked;
                commit();
              }}
            />{" "}
            Povolit ověřené lokální úpravy bez dalšího potvrzení
          </label>
          <small>
            Automatický běh používá bezplatné modely. Cenový strop je 0 USD.
          </small>
          {(
            [
              ["steps", "Nejvýše kroků", 1, 24],
              ["requests", "Nejvýše požadavků", 2, 32],
              ["tokens", "Rozpočet tokenů (odhad)", 4000, 200000],
              ["repairs", "Nejvýše oprav kroku", 0, 2],
            ] as const
          ).map(([key, label, min, max]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                defaultValue={u.execution[key]}
                min={min}
                max={max}
                onBlur={(e) => {
                  u.execution[key] = Math.max(
                    min,
                    Math.min(max, Math.floor(+e.target.value)),
                  );
                  e.currentTarget.value = String(u.execution[key]);
                  commit();
                }}
              />
            </label>
          ))}
        </fieldset>
      </details>
      <textarea
        placeholder="Jeden úkol na řádek"
        value={draft}
        onChange={(e) => set(e.target.value)}
      />
      <button
        className="primary"
        disabled={!draft.trim()}
        onClick={() => {
          for (const t of draft.split("\n"))
            if (t.trim()) enqueue(p, t.trim(), context);
          set("");
          commit();
        }}
      >
        Přidat do fronty
      </button>
      {(busy || running) && (
        <button onClick={stop}>Pozastavit běžící úkol</button>
      )}
      {[...u.tasks]
        .sort((a, b) => b.priority - a.priority)
        .map((t) => {
          const locked =
            t.depends &&
            !u.tasks.some(
              (v) => v.id === t.depends && v.status === "Dokončeno",
            );
          const cost = u.usage.filter((x) => x.task === t.id);
          return (
            <article key={t.id}>
              <small>
                {t.status} {running === t.id ? "· automatický běh" : ""} · krok{" "}
                {Math.min(t.step + 1, t.steps.length)}/{t.steps.length}
              </small>
              <h3>{t.name}</h3>
              <p>{t.description}</p>
              {t.engine && (
                <p>
                  {t.plan
                    ? "Uložené soubory · " +
                      Object.keys(t.plan.filesReady).length +
                      "/" +
                      t.plan.files.length
                    : "Příprava architektury aplikace"}
                </p>
              )}
              {t.plan && (
                <details>
                  <summary>Mapa souborů</summary>
                  <p>{t.plan.summary}</p>
                  <ul>
                    {t.plan.files.map(({ path, purpose, needs }) => (
                      <li key={path}>
                        {path} · {purpose}
                        {needs.length ? " · používá " + needs.join(", ") : ""}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="bar">
                <button
                  onClick={() => {
                    t.priority++;
                    commit();
                  }}
                >
                  ↑ Priorita {t.priority}
                </button>
                <button
                  onClick={() => {
                    t.priority--;
                    commit();
                  }}
                >
                  ↓
                </button>
                <select
                  aria-label="Závislost"
                  value={t.depends}
                  onChange={(e) => {
                    if (cyclicDependency(u.tasks, t.id, e.target.value)) {
                      notify("Tato závislost by vytvořila cyklus.");
                      return;
                    }
                    t.depends = e.target.value;
                    commit();
                  }}
                >
                  <option value="">Bez závislosti</option>
                  {u.tasks
                    .filter((x) => x !== t)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              </div>
              <ol>
                {t.steps.map((x, i) => (
                  <li key={i}>
                    {t.step > i ? "✓ " : i === t.step ? "→ " : ""}
                    {x}
                  </li>
                ))}
              </ol>
              {!["Dokončeno", "Zrušeno"].includes(t.status) && (
                <>
                  <button
                    className="accent"
                    disabled={!!locked || busy}
                    onClick={() => start(t)}
                  >
                    {locked
                      ? "Čeká na závislost"
                      : t.status === "Čeká na potvrzení"
                        ? "Otevřít návrh"
                        : t.steps.length
                          ? "Pokračovat v úkolu"
                          : "Spustit plánování"}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      record(t, "Zrušeno", "Zrušeno uživatelem");
                      commit();
                    }}
                  >
                    Zrušit úkol
                  </button>
                </>
              )}
              <details>
                <summary>
                  Historie · {t.model} · {cost.length} požadavků
                </summary>
                {t.history.map((v, i) => (
                  <p key={i}>{v}</p>
                ))}
                {cost.map((r, i) => (
                  <p key={i}>
                    {r.provider} · {r.actualModel ?? r.model} · {r.input ?? "?"}{" "}
                    / {r.output ?? "?"} tokenů
                    {r.reasoning != null ? " · uvažování " + r.reasoning : ""}
                    {r.cost != null ? " · $" + r.cost : ""}
                    {" · " + (r.ms / 1000).toFixed(1) + " s"}
                  </p>
                ))}
                {t.checkpoint && (
                  <button onClick={() => show("Body obnovy")}>
                    Poslední checkpoint
                  </button>
                )}
              </details>
            </article>
          );
        })}
    </>
  );
}
function Knowledge({ p, attach, commit, open }: Props) {
  const [q, Q] = useState("");
  const blocks = useMemo(() => indexItems(p.items), [p.items]);
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  return (
    <>
      <input
        placeholder="Hledat místně v obsahu projektu"
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
      <p>Přidej soubory sponkou v chatu. Zde vybereš jen relevantní části.</p>
      {blocks
        .map((b) => ({
          ...b,
          score: terms.filter((t) =>
            (b.item.name + b.path + b.text).toLowerCase().includes(t),
          ).length,
        }))
        .filter((b) => b.score || !terms.length)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12)
        .map(({ item, path, text, start }, i) => (
          <article key={i}>
            <button onClick={() => open(item.id)}>
              {item.name} / {path} · {start + 1}
            </button>
            <p>{text.slice(0, 180)}</p>
            <button
              className="accent"
              onClick={() => attach(text, path || undefined, item)}
            >
              Připojit úryvek
            </button>
          </article>
        ))}
      <h3>Paměť projektu</h3>
      {["Rozhodnutí", "Známé chyby", "Požadavky", "Architektura"].map(
        (n, i) => (
          <label key={n}>
            {n}
            <textarea
              value={p.studio.memory[i] || ""}
              onChange={(e) => {
                p.studio.memory[i] = e.target.value;
                commit();
              }}
            />
          </label>
        ),
      )}
      <label>
        <input
          type="checkbox"
          checked={p.studio.remember}
          onChange={() => {
            p.studio.remember = !p.studio.remember;
            commit();
          }}
        />{" "}
        Posílat paměť modelu
      </label>
    </>
  );
}
export function Studio(props: Props) {
  const { p, view, providers, commit, select, show, busy } = props,
    u = p.studio,
    c = p.chats.find((x) => x.id === p.active)!;
  const [status, S] = useState<Record<string, string>>({});
  const [promptText, set] = useState("");
  return (
    <div className="studio">
      {view === pages[9] ? (
        <Benchmarks
          key={u.provider}
          provider={u.provider}
          enabled={
            providers.some((x) => x.name === u.provider && x.enabled) &&
            !u.disabled.includes(u.provider)
          }
          results={u.benchmarks}
          save={(value) => {
            u.benchmarks = [value, ...u.benchmarks].slice(0, 50);
            commit();
          }}
        />
      ) : view === pages[7] ? (
        <Research add={props.add} />
      ) : view === pages[8] ? (
        <Deploy
          items={p.items}
          analyze={(v) => {
            c.draft = v;
            u.mode = "ASK";
            commit();
            show();
          }}
        />
      ) : view === pages[0] ? (
        <Agent {...props} />
      ) : view === pages[1] ? (
        <>
          <p>
            Klíče patří do .env.local na serveru. Po změně restartuj server.
            Neznámá cena je v režimu FREE ONLY blokována.
          </p>
          {providers.map((v) => (
            <article key={v.name}>
              <h3>
                {v.name} {u.provider === v.name ? "· vybráno" : ""}
              </h3>
              <small>
                {v.enabled ? "Nakonfigurováno" : "Nenastaveno"} ·{" "}
                {v.env + (v.name === "Ollama" ? "_ENABLED" : "_API_KEY")}
              </small>
              <p>{status[v.name] || "Kvóta neznámá"}</p>
              <button
                disabled={!v.enabled || busy}
                onClick={() =>
                  attempt(async () => {
                    S({ ...status, [v.name]: "Testuji…" });
                    try {
                      const m = await api("providerTest", { provider: v.name });
                      S({
                        ...status,
                        [v.name]: m.models + " modelů · " + m.free + " zdarma",
                      });
                    } catch (e) {
                      S({ ...status, [v.name]: String(e) });
                    }
                  })
                }
              >
                Test připojení
              </button>
              <button
                disabled={busy || !v.enabled || u.disabled.includes(v.name)}
                onClick={() => {
                  select(v.name, "");
                  show("AI modely");
                }}
              >
                Vybrat model
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  u.disabled = u.disabled.includes(v.name)
                    ? u.disabled.filter((x) => x !== v.name)
                    : [...u.disabled, v.name];
                  commit();
                }}
              >
                {u.disabled.includes(v.name)
                  ? "Zapnout"
                  : "Vypnout pro projekt"}
              </button>
            </article>
          ))}
        </>
      ) : view === pages[2] ? (
        <UsagePanel {...props} />
      ) : view === pages[3] ? (
        <Knowledge {...props} />
      ) : view === pages[4] ? (
        <Points {...props} />
      ) : view === pages[5] ? (
        <>
          <button
            onClick={() => {
              u.active = -1;
              commit();
            }}
          >
            Bez asistenta
          </button>
          <button
            onClick={() => {
              u.assistants.unshift({
                name: "Nový asistent",
                icon: "✦",
                description: "",
                instructions: "",
                provider: "",
                model: "",
                mode: "ASK",
                files: [],
              });
              u.active = -1;
              commit();
            }}
          >
            Nový asistent
          </button>
          {u.assistants.map((a, i) => (
            <details key={i}>
              <summary>
                {a.icon} {a.name} {i === u.active ? "· aktivní" : ""}
              </summary>
              {(
                [
                  "name",
                  "icon",
                  "description",
                  "instructions",
                  "provider",
                  "model",
                ] as const
              ).map((k, j) => (
                <label key={k}>
                  {
                    [
                      "Jméno",
                      "Ikona",
                      "Popis",
                      "Instrukce",
                      "Poskytovatel",
                      "ID modelu",
                    ][j]
                  }
                  <input
                    value={a[k]}
                    onChange={(e) => {
                      a[k] = e.target.value;
                      commit();
                    }}
                  />
                </label>
              ))}
              <select
                value={a.mode}
                onChange={(e) => {
                  a.mode = e.target.value as typeof a.mode;
                  commit();
                }}
              >
                {modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <p>{rules[a.mode] || "Návrhy s potvrzením"}</p>
              {p.items.map((x) => (
                <label key={x.id}>
                  <input
                    type="checkbox"
                    checked={a.files.includes(x.id)}
                    onChange={() => {
                      a.files = a.files.includes(x.id)
                        ? a.files.filter((v) => v !== x.id)
                        : [...a.files, x.id];
                      commit();
                    }}
                  />
                  {x.name} · první úryvek
                </label>
              ))}
              <button
                disabled={busy}
                onClick={() => {
                  u.active = i;
                  u.mode = a.mode;
                  if (a.model) select(a.provider || u.provider, a.model);
                  commit();
                  show();
                }}
              >
                Aktivovat
              </button>
              <button
                onClick={() => {
                  u.assistants.push({
                    ...structuredClone(a),
                    name: a.name + " · kopie",
                  });
                  commit();
                }}
              >
                Duplikovat
              </button>
              <button
                onClick={() => download("asistent.json", JSON.stringify(a))}
              >
                Exportovat
              </button>
            </details>
          ))}
        </>
      ) : view === pages[6] ? (
        <>
          <textarea
            placeholder="Text promptu"
            value={promptText}
            onChange={(e) => set(e.target.value)}
          />
          <button
            disabled={!promptText.trim()}
            onClick={() => {
              u.prompts.unshift(promptText);
              set("");
              commit();
            }}
          >
            Uložit prompt
          </button>
          {u.prompts.map((v, i) => (
            <article key={i}>
              <p>{v}</p>
              <button
                onClick={() => {
                  c.draft += v;
                  commit();
                  show();
                }}
              >
                Vložit do chatu
              </button>
              <button
                onClick={() => {
                  u.prompts.splice(i, 1);
                  commit();
                }}
              >
                Smazat
              </button>
            </article>
          ))}
        </>
      ) : null}
    </div>
  );
}
export function demo() {
  const p = fresh("Business Workspace · ukázka"),
    doc = create("Dokumenty", "Podnikatelský plán"),
    sheet = create("Tabulky", "Rozpočet"),
    chart = create("Grafy", "Přehled"),
    app = create("Aplikace", "Výdaje");
  doc.data.text =
    "# Podnikatelský plán\n\n## Nabídka\nDigitální studio.\n\n## Prodej\nPřímé oslovení.\n\n## Finance\nMěsíční rozpočet.";
  sheet.data.sheets.List1 = [
    ["Položka", "Kč"],
    ["Příjem", "40000"],
    ["Náklady", "15000"],
    ["Zbývá", "=B2-B3"],
  ];
  chart.data.graph = {
    source: sheet.id,
    sheet: "List1",
    range: "A1:B4",
    type: "bar",
    color: "#6453df",
    legend: true,
    x: "",
    y: "",
  };
  app.data.files = {
    "index.html":
      '<link rel="stylesheet" href="style.css"><h1>Výdaje</h1><input type="number" id="amount"><button id="add">Přidat</button><p id="total">0</p><script src="script.js"></script>',
    "style.css":
      "body{font:18px system-ui;padding:30px}button{background:#5940df;color:white;padding:10px}",
    "script.js":
      'let sum=0;document.querySelector("#add").onclick=()=>{sum+=Number(document.querySelector("#amount").value);document.querySelector("#total").textContent=String(sum)}',
  };
  const deck = create("Dokumenty", "Prezentace · Měsíční rozpočet");
  deck.data.text =
    "# Měsíční rozpočet\nBusiness Workspace · ukázková data\n---\n# Výhled\n| Položka | Kč |\n| --- | ---: |\n| Příjem | 40000 |\n| Náklady | 15000 |";
  p.items = [doc, sheet, chart, app, deck];
  return p;
}
