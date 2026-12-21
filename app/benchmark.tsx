import { useActionDialog } from "./action-dialog";
import { useRef, useState } from "react";
import { api, request } from "../client";
import { finishError } from "../generation";
import { events } from "../transport";
import { assess, benchmarkTasks } from "../benchmark";
import type { BenchmarkResult } from "../benchmark-result";
import type { Model } from "../studio";
import type { PreviewCheck } from "../preview-test";
import { PreviewTests } from "./preview-tests";
import { preview } from "./preview-frame";

function visionFixture() {
  const canvas = document.createElement("canvas");
  canvas.width = 520;
  canvas.height = 220;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#15305d";
  for (const [x, y] of [[55, 60], [115, 60], [330, 60], [390, 60], [330, 125], [390, 125]])
    ctx.fillRect(x, y, 42, 42);
  return canvas.toDataURL("image/jpeg", 0.9);
}

export default function Benchmarks({
  provider,
  enabled,
  results,
  save,
}: {
  provider: string;
  enabled: boolean;
  results: BenchmarkResult[];
  save: (result: BenchmarkResult) => void;
}) {
  const ask = useActionDialog();
  const [models, setModels] = useState<Model[]>([]);
  const [model, select] = useState("");
  const [task, setTask] = useState<(typeof benchmarkTasks)[number]>(
    benchmarkTasks[0],
  );
  const [busy, B] = useState(false);
  const [message, M] = useState("");
  const [runtime, setRuntime] = useState<{
    result: BenchmarkResult;
    source: string;
    tests: PreviewCheck[];
  }>();
  const pending = useRef(false);
  const requiresVision = task.id === "vision";
  const canRun = !!model && enabled && (requiresVision
    ? !!models.find((entry) => entry.id === model && entry.vision)
    : true);
  async function run() {
    if (!canRun || pending.current || busy) return;
    pending.current = true;
    if ((await ask({
        title: "Odeslat testovací data",
        detail: "Vybranému bezplatnému modelu se odešlou jen vestavěná testovací data" +
          (requiresVision ? " včetně testovacího obrázku." : "."),
        accept: "Spustit test",
      })) === null) {
      pending.current = false;
      return;
    }
    B(true);
    M("");
    setRuntime(undefined);
    const start = performance.now();
    const result: BenchmarkResult = {
      task: task.name,
      taskId: task.id,
      provider,
      model,
      date: new Date().toISOString(),
      ms: 0,
      assessment: "",
    };
    let responseArrived = false;
    let runningCheck = false;
    try {
      const response = await request("chat", {
        mode: task.mode,
        provider,
        model,
        paid: false,
        outputLimit: 1600,
        ...(requiresVision ? { image: visionFixture() } : {}),
        messages: [{ role: "user", content: task.prompt }],
      });
      if (!response.body) throw Error("Prázdná odpověď.");
      let text = "",
        finish = "";
      for await (const event of events(response.body)) {
        if (event.error) throw Error(event.error.message);
        const choice = event.choices?.[0];
        if (
          typeof choice?.delta?.content === "string" &&
          choice.delta.content
        ) {
          result.first ??= Math.round(performance.now() - start);
          text += choice.delta.content;
          if (text.length > 100000) throw Error("Příliš dlouhá odpověď testu.");
        }
        finish = choice?.finish_reason || finish;
        if (Number.isFinite(event.usage?.prompt_tokens))
          result.input = event.usage.prompt_tokens;
        if (Number.isFinite(event.usage?.completion_tokens))
          result.output = event.usage.completion_tokens;
        if (Number.isFinite(event.usage?.cost)) result.cost = event.usage.cost;
      }
      const error = finishError(finish);
      if (error || !text.trim()) throw Error(error || "Chybí text.");
      responseArrived = true;
      const evaluated = assess(task, text);
      result.assessment = evaluated.outcome === "manual" ? evaluated.text + "\n" + text.slice(0, 1600) : evaluated.text;
      result.outcome = evaluated.outcome;
      if (evaluated.runtime) {
        runningCheck = true;
        setRuntime({ result, source: preview(evaluated.runtime.files), tests: evaluated.runtime.tests });
      }
    } catch (error) {
      result.outcome = responseArrived ? "failed" : "unavailable";
      result.assessment =
        error instanceof Error ? error.message.slice(0, 200) : "Test selhal.";
    } finally {
      result.ms = Math.round(performance.now() - start);
      if (!runningCheck) {
        save(result);
        pending.current = false;
        B(false);
      }
    }
  }
  return (
    <>
    <fieldset disabled={busy || !enabled}>
      <p>
        {provider} · každý test použije jeden bezplatný požadavek s vestavěnými daty. HTML úlohy ověřují skutečné kliknutí a změnu stavu v izolovaném náhledu.
      </p>
      <button
        onClick={() =>
          void api("models", { provider })
            .then((pool: Model[]) => {
              const free = pool.filter((x) => x.free);
              setModels(free);
              select(free[0]?.id || "");
              if (!free.length) M("Služba nenabízí ověřený bezplatný model.");
            })
            .catch((error) => M(String(error)))
        }
      >
        Načíst modely zdarma
      </button>
      {message && <p role="alert">{message}</p>}
      <label>
        Model
        <select value={model} onChange={(e) => select(e.target.value)}>
          {models.map((m) => (
            <option key={m.id} value={m.id}>
                  {m.name} · {results.some((r) => r.provider === provider && r.model === m.id && r.outcome && r.outcome !== "unavailable") ? "testováno" : "živě neověřeno"}
            </option>
          ))}
        </select>
      </label>
      <label>
        Úloha
        <select
          value={task.id}
          onChange={(e) =>
            setTask(
              benchmarkTasks.find((v) => v.id === e.target.value) ??
                benchmarkTasks[0],
            )
          }
        >
          {benchmarkTasks.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      {requiresVision && !canRun && <p>Vyber bezplatný model s podporou obrázků.</p>}
      <button disabled={!canRun} onClick={() => void run()}>
        {busy ? "Probíhá test…" : "Spustit jeden test"}
      </button>
      {results.map((r, i) => (
        <article key={i}>
          <strong>
            {r.task} · {r.provider} / {r.model}
          </strong>
          <p>
            {new Date(r.date).toLocaleString("cs")} · {r.ms} ms · první text{" "}
            {r.first ?? "—"} ms · {r.input ?? "—"} / {r.output ?? "—"} tokenů ·{" "}
            {r.cost ?? "—"} USD
          </p>
          <p style={{ whiteSpace: "pre-wrap" }}>{r.assessment}</p>
        </article>
      ))}
    </fieldset>
    {runtime && (
      <PreviewTests
        key={runtime.result.date}
        source={runtime.source}
        tests={runtime.tests}
        autoRun
        onComplete={(ok, error) => {
          save({ ...runtime.result, outcome: ok ? "passed" : "failed",
            assessment: ok ? "Funkční kontrola v prohlížeči prošla." : error || "Funkční kontrola v prohlížeči selhala.",
          });
          pending.current = false;
          B(false);
        }}
      />
    )}
    </>
  );
}
