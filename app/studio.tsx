import { useActionDialog } from "./action-dialog";
import Benchmarks from "./benchmark";
import { cyclicDependency } from "../agent";
import { editReady } from "../project-edit";
import { memoryFields } from "../project-context";
import {
  codeExcerpt,
  indexedItem,
  occurrences,
  searchIndex,
} from "../project-index";

import { Research, Deploy } from "./services";
import { useState, useMemo, useRef } from "react";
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
import { Diff } from "./diff-view";
import { ProviderConnections, personalNames, type Connection } from "./provider-setup";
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
  providers: Connection[];
  personalKeys: boolean;
  openRouterOAuth?: boolean;
  refresh: (provider: string) => void | Promise<void>;
  retryAt: (name: string) => number;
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
        {rows.some((v) => v.browserTest) && (
          <p>
            Funkční ověření · {rows.filter((v) => v.browserTest === "passed").length} úspěšných
            {" · "}{rows.filter((v) => v.browserTest === "failed").length} neúspěšných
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
              {t.edit && (
                <p>
                  Revize {t.edit.rev} ·{" "}
                  {
                    new Set(
                      [...t.edit.edits, ...(t.edit.changes ?? [])].map(
                        ({ path }) => path,
                      ),
                    ).size
                  }{" "}
                  rozpracovaných souborů z {t.edit.files?.length ?? 0}
                </p>
              )}
              {!!t.requirements?.length && (
                <details>
                  <summary>Požadavky · {t.requirements.length}</summary>
                  <ol>
                    {t.requirements.map((requirement) => {
                      const ready =
                        requirement.paths.length > 0 &&
                        requirement.paths.every((path) =>
                          t.plan
                            ? Object.hasOwn(t.plan.filesReady, path)
                            : t.edit && editReady(t.edit, path),
                        );
                      return (
                        <li key={requirement.id}>
                          <strong>{requirement.id}</strong> ·{" "}
                          {ready
                            ? t.status === "Dokončeno"
                              ? "přijato"
                              : "v návrhu"
                            : "čeká"}
                          {requirement.paths.length
                            ? " · " + requirement.paths.join(", ")
                            : ""}
                          <div>{requirement.text}</div>
                        </li>
                      );
                    })}
                  </ol>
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
                  Historie · {t.intelligence ? t.intelligence + " · " : ""}{t.model} · {cost.length} požadavků
                </summary>
                {t.history.map((v, i) => (
                  <p key={i}>{v}</p>
                ))}
                {cost.map((r, i) => (
                  <p key={i}>
                    {r.provider} · {r.actualModel ?? r.model} · {r.input ?? "?"}{" "}
                    / {r.output ?? "?"} tokenů
                    {r.reasoning != null ? " · uvažování " + r.reasoning : ""}
                    {r.cost != null ? " · $" + r.cost : " · cena nevykázána"}
                    {r.remaining != null ? " · zbývá " + r.remaining : ""}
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
function Knowledge({ p, attach, commit, open, show }: Props) {
  const [query, setQuery] = useState("");
  const [application, setApplication] = useState("");
  const [symbolOnly, setSymbolOnly] = useState(false);
  const [shown, showMore] = useState(30);
  const apps = p.items.filter((item) => item.kind === "Aplikace");
  const item = apps.find(({ id }) => id === application);
  const index = item && indexedItem(item);
  const hits =
    index && symbolOnly && query.trim()
      ? occurrences(index, query.trim())
      : undefined;
  const ranked = index && searchIndex(index, query);
  const blocks = useMemo(
    () => indexItems(p.items.filter((item) => item.kind !== "Aplikace")),
    [p.items],
  );
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (
    <>
      {apps.length > 0 && (
        <label>
          Aplikace v místním indexu{" "}
          <select
            value={item?.id ?? ""}
            onChange={(e) => {
              setApplication(e.target.value);
              showMore(30);
            }}
          >
            <option value="">Dokumenty a další položky</option>
            {apps.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <input
        placeholder="Hledat místně v obsahu projektu"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          showMore(30);
        }}
      />
      {index && item && (
        <>
          <label>
            <input
              type="checkbox"
              checked={symbolOnly}
              onChange={(e) => {
                setSymbolOnly(e.target.checked);
                showMore(30);
              }}
            />{" "}
            Všechny výskyty přesného názvu
          </label>
          <p>
            {index.entries.size} souborů ·{" "}
            {hits ? hits.length + " výskytů" : ranked?.length + " výsledků"}
          </p>
          {hits
            ? hits.slice(0, shown).map(({ path, line, pos }) => (
                <article key={path + ":" + pos}>
                  <strong>
                    {path} · řádek {line}
                  </strong>
                  <p>
                    {index.entries
                      .get(path)!
                      .source.split("\n")
                      [line - 1].slice(0, 180)}
                  </p>
                  <button
                    onClick={() =>
                      attach(
                        codeExcerpt(index.entries.get(path)!, query, 1500),
                        path,
                        item,
                      )
                    }
                  >
                    Připojit úryvek
                  </button>
                </article>
              ))
            : ranked?.slice(0, shown).map(({ path, item: entry }) => (
                <article key={path}>
                  <strong>{path}</strong> · {entry.type}
                  <p>
                    {entry.symbols
                      .slice(0, 8)
                      .map(({ signature }) => signature)
                      .join(", ")}
                  </p>
                  {!!index.dependencies.get(path)?.length && (
                    <small>
                      Závislosti · {index.dependencies.get(path)!.join(", ")}
                    </small>
                  )}
                  {!!index.dependents.get(path)?.length && (
                    <small>
                      Používají · {index.dependents.get(path)!.join(", ")}
                    </small>
                  )}
                  <button
                    onClick={() =>
                      attach(codeExcerpt(entry, query, 1800), path, item)
                    }
                  >
                    Připojit úryvek
                  </button>
                </article>
              ))}
          {(hits?.length ?? ranked?.length ?? 0) > shown && (
            <button onClick={() => showMore(shown + 30)}>Další výsledky</button>
          )}
        </>
      )}
      {!index &&
        blocks
          .map((block) => ({
            ...block,
            score: words.filter((term) =>
              (block.item.name + block.text).toLowerCase().includes(term),
            ).length,
          }))
          .filter((b) => b.score || !words.length)
          .sort((a, b) => b.score - a.score)
          .slice(0, 12)
          .map(({ item, path, text, start }, i) => (
            <article key={i}>
              <button onClick={() => open(item.id)}>
                {item.name} · {start + 1}
              </button>
              <p>{text.slice(0, 180)}</p>
              <button onClick={() => attach(text, path || undefined, item)}>
                Připojit úryvek
              </button>
            </article>
          ))}
      <h3>Paměť projektu</h3>
      <details>
        <summary>Účel, rozhodnutí a další poznámky</summary>
        {memoryFields.map((label, index) => (
          <label key={label}>
            {label}
            <textarea
              maxLength={30000}
              value={p.studio.memory[index] ?? ""}
              onChange={(e) => {
                while (p.studio.memory.length <= index)
                  p.studio.memory.push("");
                p.studio.memory[index] = e.target.value;
                commit();
              }}
            />
          </label>
        ))}
      </details>
      <p>
        Projekt má{" "}
        {p.studio.tasks.filter((job) => job.status === "Dokončeno").length}{" "}
        dokončených úkolů a{" "}
        {
          p.studio.tasks.filter(
            (job) => !["Dokončeno", "Zrušeno"].includes(job.status),
          ).length
        }{" "}
        otevřených úkolů.
      </p>
      <button onClick={() => show("Agent Studio")}>
        Otevřít úkoly projektu
      </button>
      <label>
        <input
          type="checkbox"
          checked={p.studio.remember}
          onChange={(e) => {
            p.studio.remember = e.target.checked;
            commit();
          }}
        />{" "}
        Posílat vybrané části paměti modelu
      </label>
    </>
  );
}

export function Studio(props: Props) {
  const { p, view, providers, commit, select, show, busy } = props,
    u = p.studio,
    c = p.chats.find((x) => x.id === p.active)!;
  const [status, S] = useState<Record<string, string>>({});
  const activeTests = useRef(new Set<string>());
  const [promptText, set] = useState("");
  function toggleProvider(name: string) {
    u.disabled = u.disabled.includes(name)
      ? u.disabled.filter((entry) => entry !== name)
      : [...u.disabled, name];
    commit();
  }
  function chooseProvider(name: string) {
    select(name, "");
    show("AI modely");
  }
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
          <div className="row providerActions">
            <button disabled={busy} onClick={() => show("Průvodce AI")}>Připojit AI</button>
            <button disabled={busy || u.route === "Auto"} onClick={() => {
              u.route = "Auto";
              commit();
            }}>Zapnout automatický výběr</button>
          </div>
          {props.personalKeys && <ProviderConnections
            providers={providers} personalKeys refresh={props.refresh} busy={busy}
            history={u.usage} disabled={u.disabled} toggle={toggleProvider} choose={chooseProvider}
            selected={u.route === "Manual" ? { provider: u.provider, model: props.s.model } : undefined}
            retryAt={props.retryAt} openRouterOAuth={props.openRouterOAuth}
          />}
          <details>
            <summary>Nastavení pro správce</summary>
            <p>Klíče patří do .env.local na serveru. Po změně restartuj server.</p>
            <ul>{providers.map(({ name, env }) => (
              <li key={name}>{name} · {env + (["Ollama", "LMStudio", "LlamaCpp"].includes(name) ? "_ENABLED" : "_API_KEY")}</li>
            ))}</ul>
          </details>
          {providers.filter((v) => !props.personalKeys || !personalNames.includes(v.name)).map((v) => (
            <article key={v.name}>
              <h3>
                {v.name} {u.provider === v.name ? "· vybráno" : ""}
              </h3>
              <small>
                {v.enabled ? "Připojeno" : "Nenastaveno"}
              </small>
              <p>{status[v.name] || "Kvóta neznámá"}</p>
              <button
                disabled={!v.enabled || busy || status[v.name] === "Testuji…"}
                onClick={() =>
                  attempt(async () => {
                    if (activeTests.current.has(v.name)) return;
                    activeTests.current.add(v.name);
                    S((previous) => ({ ...previous, [v.name]: "Testuji…" }));
                    try {
                      const m = await api("providerTest", { provider: v.name });
                      S((previous) => ({
                        ...previous,
                        [v.name]: m.models + " modelů · " + m.free + " zdarma" +
                          (typeof m.note === "string" ? " · " + m.note : ""),
                      }));
                    } catch (e) {
                      S((previous) => ({ ...previous, [v.name]: String(e) }));
                    } finally {
                      activeTests.current.delete(v.name);
                    }
                  })
                }
              >
                Test připojení
              </button>
              <button
                disabled={busy || !v.enabled || u.disabled.includes(v.name)}
                onClick={() => chooseProvider(v.name)}
              >
                Vybrat model
              </button>
              <button
                disabled={busy}
                onClick={() => toggleProvider(v.name)}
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
