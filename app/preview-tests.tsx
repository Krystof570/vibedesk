import { useEffect, useMemo, useRef, useState } from "react";
import { previewCheck, type PreviewCheck } from "../preview-test";
import { previewEntries } from "./preview-data";
import { preview, previewDocument } from "./preview-frame";
import { compilePreview, scriptEntry } from "./compile";

export type PreviewResult = {
  selector: string;
  click: string;
  name: string;
  expected: string;
  actual: string;
  ok: boolean;
  path?: string;
};
type Run = {
  source: string;
  steps: PreviewCheck[];
  session: string;
  html: string;
  index: number;
  id: string;
  entries: [string, string][];
  passed: boolean;
  timer?: ReturnType<typeof setTimeout>;
};

const initial: PreviewCheck = {
  name: "",
  selector: "",
  expected: "",
  click: "",
  fill: "",
  value: "",
  restart: false,
  visible: false,
};

export function PreviewTests({
  source,
  tests,
  save,
  repair,
  autoRun,
  onComplete,
}: {
  source: string | undefined;
  tests: PreviewCheck[];
  save?: (tests: PreviewCheck[]) => void;
  repair?: (result: PreviewResult) => void;
  autoRun?: boolean;
  onComplete?: (ok: boolean, error?: string) => void;
}) {
  const [form, formSet] = useState(initial);
  const [frameSource, frameSet] = useState("");
  const [results, resultsSet] = useState<PreviewResult[]>([]);
  const [error, errorSet] = useState("");
  const [tested, testedSet] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const active = useRef<Run>(undefined);
  const completed = useRef(onComplete);
  completed.current = onComplete;

  function stop(message = "") {
    const run = active.current;
    clearTimeout(run?.timer);
    active.current = undefined;
    frameSet("");
    errorSet(message);
    if (run) completed.current?.(!message && run.passed && run.index === run.steps.length, message);
  }

  function load(run: Run) {
    run.id = "";
    run.session = crypto.randomUUID();
    run.html = previewDocument(run.source, {
      enabled: true,
      entries: run.entries,
      session: run.session,
    });
    frameSet(run.html);
    run.timer = setTimeout(() => stop("Testovací náhled se nenačetl."), 4500);
  }

  function step(run: Run) {
    const target = frame.current?.contentWindow;
    if (!target || run.id) return;
    clearTimeout(run.timer);
    run.id = crypto.randomUUID();
    const test = run.steps[run.index];
    frame.current!.style.width = (test.width ?? 1000) + "px";
    target.postMessage(
      {
        ...test,
        kind: "preview-check",
        checkRuntime: true,
        session: run.session,
        id: run.id,
      },
      "*",
    );
    run.timer = setTimeout(
      () => stop("Náhled nedokončil krok „" + test.name + "“."),
      4500,
    );
  }

  useEffect(() => {
    function receive(event: MessageEvent) {
      const run = active.current;
      if (
        !run ||
        event.origin !== "null" ||
        event.source !== frame.current?.contentWindow
      )
        return;
      const data = event.data;
      if (run.session !== data?.session) return;
      if (data.kind === "preview-data") {
        const entries = previewEntries(data.entries);
        if (entries) run.entries = entries;
        return;
      }
      if (
        data.kind !== "preview-check" ||
        !run.id ||
        run.id !== data.id ||
        typeof data.ok !== "boolean" ||
        typeof data.actual !== "string" ||
        data.actual.length > 200
      )
        return;
      clearTimeout(run.timer);
      const current = run.steps[run.index];
      resultsSet((list) => [
        ...list,
        {
          name: current.name,
          selector: current.selector,
          click: current.click,
          expected: current.visible ? "viditelný" : current.expected,
          actual: data.actual,
          ok: data.ok,
          path:
            typeof data.path === "string" ? data.path.slice(0, 230) : undefined,
        },
      ]);
      run.id = "";
      run.index++;
      run.passed = run.passed && data.ok;
      if (!data.ok || run.index === run.steps.length) {
        testedSet(run.source);
        stop();
      } else if (run.steps[run.index].restart) load(run);
      else step(run);
    }

    window.addEventListener("message", receive);
    return () => {
      window.removeEventListener("message", receive);
      clearTimeout(active.current?.timer);
    };
  }, []);

  function start() {
    if (!source || active.current || !tests.length) return;
    const run = {
      source,
      steps: [...tests],
      session: "",
      html: "",
      index: 0,
      id: "",
      entries: [],
      passed: true,
    };
    resultsSet([]);
    errorSet("");
    active.current = run;
    load(run);
  }

  useEffect(() => {
    if (autoRun) start();
  }, [autoRun, source]);

  const running = !!frameSource;
  return (
    <details className="functionalChecks" open={autoRun || undefined}>
      <summary>Testy aplikace · {tests.length}</summary>
      <p>
        Kontroly běží od začátku v izolované kopii náhledu s prázdnými daty. Po
        selhání se sada zastaví.
      </p>
      <ol>
        {tests.map((entry, index) => (
          <li key={index}>
            {entry.name} · {entry.selector}
            {save && (
              <button
                disabled={running}
                onClick={() => save(tests.filter((_, n) => n !== index))}
              >
                Odebrat test
              </button>
            )}
          </li>
        ))}
      </ol>
      <div className="bar">
        {save && (
          <>
            {(
              [
                ["name", "Název testu"],
                ["selector", "Selektor kontroly"],
                ["expected", "Očekávaná hodnota testu"],
                ["click", "Kliknout na selektor"],
                ["fill", "Vyplnit selektor"],
                ["value", "Testovací vstup"],
              ] as const
            ).map(([field, label]) => (
              <label key={field}>
                {label}{" "}
                <input
                  maxLength={
                    field === "name"
                      ? 80
                      : field === "expected" || field === "value"
                        ? 200
                        : 160
                  }
                  value={form[field]}
                  onChange={(e) =>
                    formSet({ ...form, [field]: e.target.value })
                  }
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={form.visible}
                onChange={(e) =>
                  formSet({ ...form, visible: e.target.checked })
                }
              />{" "}
              Ověřit viditelnost
            </label>
            <label>
              <input
                type="checkbox"
                checked={form.restart}
                onChange={(e) =>
                  formSet({ ...form, restart: e.target.checked })
                }
              />{" "}
              Před krokem obnovit náhled
            </label>
            <label>
              Šířka náhledu{" "}
              <select
                value={form.width ?? 1000}
                onChange={(e) =>
                  formSet({ ...form, width: Number(e.target.value) })
                }
              >
                <option value={1000}>Počítač</option>
                <option value={768}>Tablet</option>
                <option value={375}>Mobil</option>
              </select>
            </label>
            <button
              disabled={running || tests.length >= 20}
              onClick={() => {
                const checked = previewCheck.safeParse(form);
                if (!checked.success)
                  return errorSet("Vyplň název a platný selektor kontroly.");
                save([...tests, checked.data]);
                formSet(initial);
                errorSet("");
              }}
            >
              Uložit test
            </button>
          </>
        )}
        <button disabled={!source || !tests.length || running} onClick={start}>
          Spustit sadu testů
        </button>
        {running && (
          <button onClick={() => stop("Testy pozastaveny.")}>
            Zastavit testy
          </button>
        )}
      </div>
      {error && <p role="status">{error}</p>}
      {tested && tested !== source && (
        <p>Výsledky patří ke starší verzi kódu. Zopakuj sadu.</p>
      )}
      {results.map((result, index) => (
        <p key={index}>
          {result.ok ? "Prošlo" : "Selhalo"} · {result.name} · očekáváno „
          {result.expected}“ · skutečnost „{result.actual}“
          {!result.ok && repair && tested === source && (
            <button onClick={() => repair(result)}>
              Připravit opravu testu
            </button>
          )}
        </p>
      ))}
      {running && (
        <iframe
          title="Izolovaný testovací náhled"
          ref={frame}
          aria-hidden
          tabIndex={-1}
          sandbox="allow-scripts"
          srcDoc={frameSource}
          style={{
            position: "fixed",
            left: -10000,
            width: 1000,
            height: 700,
            pointerEvents: "none",
          }}
          onLoad={(e) => {
            if (
              active.current &&
              e.currentTarget.srcdoc === active.current.html
            )
              step(active.current);
          }}
        />
      )}
    </details>
  );
}

export function ProposalChecks({
  files,
  assets,
  tests,
  repair,
  autoRun,
  onComplete,
}: {
  files: Record<string, string>;
  assets?: import("../web-assets").WebAssets;
  tests: PreviewCheck[];
  repair?: (result: PreviewResult) => void;
  autoRun?: boolean;
  onComplete?: (ok: boolean, error?: string) => void;
}) {
  const [active, activate] = useState(!!autoRun);
  const contents = JSON.stringify(files);
  const sources = useMemo(() => JSON.parse(contents) as Record<string, string>, [contents]);
  const completed = useRef(onComplete);
  completed.current = onComplete;
  const [built, setBuilt] = useState<{
    files: Record<string, string>;
    source?: string;
    error?: string;
  }>();
  useEffect(() => {
    if (!active) return;
    let current = true;
    const entry = scriptEntry(sources);
    void (
      entry ? compilePreview(sources, entry, assets) : Promise.resolve(undefined)
    ).then(
      (output) => {
        if (current) setBuilt({ files: sources, source: preview(sources, output, undefined, assets) });
      },
      (error) => {
        if (current) {
          const message = String(error.message || error).slice(0, 300);
          setBuilt({
            files: sources,
            error: message,
          });
          completed.current?.(false, message);
        }
      },
    );
    return () => {
      current = false;
    };
  }, [sources, active, assets]);

  if (!active)
    return (
      <button onClick={() => activate(true)}>Ověřit návrh v náhledu</button>
    );
  if (built?.files !== sources)
    return <p role="status">Připravuji testovací náhled…</p>;
  if (built.error)
    return <p role="status">Sestavení návrhu selhalo. {built.error}</p>;
  return (
    <PreviewTests
      source={built.source}
      repair={repair}
      autoRun={autoRun}
      onComplete={onComplete}
      tests={
        tests.length
          ? tests
          : [
              {
                ...initial,
                name: "Spuštění bez výjimky",
                selector: "body",
                visible: true,
              },
            ]
      }
    />
  );
}
