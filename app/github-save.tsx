import { useActionDialog } from "./action-dialog";
import { useEffect, useRef, useState } from "react";
import { api } from "../client";
import { githubFiles, safePath, sensitive, type Item } from "../core";
import { Diff } from "./diff-view";
import { ResponseError } from "../transport";

export function ConnectGithub({ refresh }: { refresh: () => void }) {
  const [waiting, set] = useState(false),
    [error, fail] = useState("");
  const connecting = useRef(false);
  return (
    <form
      className="gitSave"
      onSubmit={async (e) => {
        e.preventDefault();
        if (connecting.current) return;
        const form = e.currentTarget,
          token = String(new FormData(form).get("token")).trim();
        form.reset();
        connecting.current = true;
        set(true);
        fail("");
        try {
          await api("connectGithub", { token });
          refresh();
        } catch (e) {
          fail(String(e));
        } finally {
          connecting.current = false;
          set(false);
        }
      }}
    >
      <h3>Připojit GitHub</h3>
      <p>
        Vytvoř{" "}
        <a
          href="https://github.com/settings/personal-access-tokens/new"
          target="_blank"
          rel="noreferrer"
        >
          omezený token na GitHubu
        </a>
        . Zvol jen cílový repozitář a u Contents nastav Read and write.
      </p>
      <label>
        Token pro tuto relaci
        <input
          type="password"
          autoComplete="off"
          name="token"
          required
          placeholder="github_pat_…"
        />
      </label>
      <p>
        Token zůstane jen v paměti serveru do odhlášení, vypršení relace nebo
        restartu. Do chatu ho nevkládej.
      </p>
      <button className="primary" disabled={waiting}>
        {waiting ? "Ověřuji…" : "Připojit GitHub"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

type Preview = {
  branch: string;
  sha: string;
  private: boolean;
  old: Record<string, string>;
  files: Record<string, string>;
  id: string;
  rev: number;
  repo: string;
};
export function GithubSave({
  initial,
  items,
  repo,
  choose,
  close,
  refresh,
  done,
}: {
  initial: string;
  items: Item[];
  repo: string;
  choose: (repo: string) => void;
  close: () => void;
  refresh: () => void;
  done: (url: string, item: Item) => void;
}) {
  const ask = useActionDialog();
  const [id, pick] = useState(initial),
    [preview, set] = useState<Preview>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [url, result] = useState(""),
    [repos, list] = useState<string[]>([]);
  const publishing = useRef(false);
  const item = items.find((i) => i.id === id);
  const [skip, omit] = useState<string[]>([]);
  const ready = !!item && /^[\w-]+\/[\w.-]+$/.test(repo);
  const current =
    preview &&
    preview.repo === repo &&
    preview.id === id &&
    preview.rev === item?.rev
      ? preview
      : undefined;
  const [retry, reload] = useState(0);
  useEffect(() => {
    let stale = false;
    set(undefined);
    omit([]);
    fail("");
    result("");
    wait(false);
    if (!item || !ready) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      wait(true);
      try {
        const files = structuredClone(githubFiles(item));
        if (
          Object.keys(files).length > 100 ||
          Object.entries(files).some(
            ([path, text]) =>
              !safePath(path) || text.length > 200000 || sensitive(text),
          ) ||
          sensitive(JSON.stringify(files))
        )
          throw Error(
            "Zkontroluj citlivé údaje, názvy a velikost souborů. Limit je 100 souborů po 200 000 znacích.",
          );
        const dest = await api("destination", { repo }, request.signal);
        if (stale) return;
        const tree = await api(
          "tree",
          { repo, branch: dest.sha },
          request.signal,
        );
        if (tree.truncated || !Array.isArray(tree.tree))
          throw Error("Neúplný strom repozitáře.");
        const old: Record<string, string> = Object.create(null),
          changes: Record<string, string> = Object.create(null);
        for (const [path, text] of Object.entries(files)) {
          if (stale) return;
          const node = tree.tree.find((n: { path: string }) => n.path === path);
          if (
            node &&
            (node.type !== "blob" || (node.mode && node.mode !== "100644"))
          )
            throw Error("Nepodporovaný typ souboru: " + path);
          const before = node
            ? (await api("blob", { repo, sha: node.sha }, request.signal)).text
            : "";
          if (!node || before !== text) {
            old[path] = before;
            changes[path] = text;
          }
        }
        if (new TextEncoder().encode(JSON.stringify(changes)).length > 790000)
          throw Error("Změny jsou příliš velké. Rozděl projekt.");
        if (!stale) {
          omit(
            Object.keys(changes).filter((k) => !changes[k].trim() && old[k]),
          );
          set({ ...dest, old, files: changes, id, rev: item.rev, repo });
        }
      } catch (e) {
        if (!stale) {
          if (e instanceof ResponseError && e.status === 401) refresh();
          fail(String(e));
        }
      } finally {
        if (!stale) wait(false);
      }
    }, 400);
    return () => {
      stale = true;
      request.abort();
      clearTimeout(timer);
    };
  }, [item, item?.rev, ready, repo, id, retry, refresh]);
  return (
    <fieldset className="gitSave scroll" disabled={busy && !!current}>
      <h3>Uložit na GitHub</h3>
      <p>
        Porovnám soubory s výchozí větví. Po schválení vytvořím samostatnou
        větev. Nic nesmažu.
      </p>
      <label>
        Co uložit
        <select value={id} onChange={(e) => pick(e.target.value)}>
          <option value="">Vybrat soubor nebo aplikaci</option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} · {i.kind}
            </option>
          ))}
        </select>
      </label>
      <label>
        Repozitář
        <input
          list="saveRepos"
          placeholder="vlastník/repozitář"
          value={repo}
          onChange={(e) => choose(e.target.value.trim())}
        />
      </label>
      <datalist id="saveRepos">
        {repos.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </datalist>
      <div className="bar">
        <button
          onClick={async () => {
            try {
              list(await api("repos"));
            } catch (e) {
              if (e instanceof ResponseError && e.status === 401) refresh();
              fail(String(e));
            }
          }}
        >
          Načíst repozitáře
        </button>
        <button onClick={close}>Zpět na GitHub</button>
      </div>
      {repos.length > 0 && (
        <select
          aria-label="Dostupné repozitáře"
          value={repo}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Vyber repozitář</option>
          {repos.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      )}
      {busy && <p role="status">Pracuji s GitHubem…</p>}
      {error && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => reload(retry + 1)}>Načíst znovu</button>
        </p>
      )}
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          Uloženo · Otevřít větev na GitHubu
        </a>
      ) : (
        current &&
        item && (
          <>
            <strong>
              {current.private ? "Soukromý" : "Pozor, veřejný"} · {repo} ·{" "}
              {current.branch}
            </strong>
            {Object.entries(current.files).map(([k, v]) => (
              <div key={k}>
                <label style={{ display: "flex" }}>
                  <input
                    type="checkbox"
                    style={{ width: "auto" }}
                    checked={!skip.includes(k)}
                    onChange={() =>
                      omit(
                        skip.includes(k)
                          ? skip.filter((x) => x !== k)
                          : [...skip, k],
                      )
                    }
                  />{" "}
                  Zahrnout {k}
                </label>
                <details open>
                  <summary>{k}</summary>
                  <Diff before={current.old[k]} after={v} />
                </details>
              </div>
            ))}
            {!Object.keys(current.files).length ? (
              <p>Žádné rozdíly oproti výchozí větvi.</p>
            ) : (
              <button
                className="primary"
                disabled={
                  busy ||
                  Object.keys(current.files).every((k) => skip.includes(k))
                }
                onClick={async () => {
                  if (publishing.current || current.rev !== item.rev) return;
                  publishing.current = true;
                  try {
                    const accepted = await ask({
                      title: "Schválit zápis na GitHub",
                      detail:
                        repo +
                        " · " +
                        (current.private
                          ? "nová soukromá větev z "
                          : "nová VEŘEJNÁ větev z ") +
                        current.branch,
                      accept: "Odeslat na GitHub",
                    });
                    if (accepted === null || current.rev !== item.rev) return;
                    wait(true);
                    const v = await api("publish", {
                      repo,
                      branch: current.branch,
                      sha: current.sha,
                      changes: Object.fromEntries(
                        Object.entries(current.files).filter(
                          ([k]) => !skip.includes(k),
                        ),
                      ),
                      title: ("VibeDesk • " + item.name).slice(0, 150),
                      pr: false,
                      expectedPrivate: current.private,
                      approved: true,
                    });
                    result(v.url);
                    done(v.url, item);
                  } catch (e) {
                    if (e instanceof ResponseError && e.status === 401)
                      refresh();
                    set(undefined);
                    fail(String(e));
                  } finally {
                    publishing.current = false;
                    wait(false);
                  }
                }}
              >
                Schválit a uložit na GitHub
              </button>
            )}
          </>
        )
      )}
    </fieldset>
  );
}
