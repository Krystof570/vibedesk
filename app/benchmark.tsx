import { useActionDialog } from "./action-dialog";
import { useState } from "react";
import { api, request } from "../client";
import { finishError } from "../generation";
import { events } from "../transport";
import { assess, benchmarkTasks } from "../benchmark";
import type { BenchmarkResult } from "../benchmark-result";
import type { Model } from "../studio";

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
  async function run() {
    if (
      !model ||
      !enabled ||
      busy ||
      (await ask({
        title: "Odeslat testovací data",
        detail: "Odešlou se vestavěná data vybranému bezplatnému modelu.",
        accept: "Spustit test",
      })) === null
    )
      return;
    B(true);
    M("");
    const start = performance.now();
    const result: BenchmarkResult = {
      task: task.name,
      provider,
      model,
      date: new Date().toISOString(),
      ms: 0,
      assessment: "",
    };
    try {
      const response = await request("chat", {
        mode: task.mode,
        provider,
        model,
        paid: false,
        outputLimit: 1600,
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
      result.assessment = assess(task, text);
    } catch (error) {
      result.assessment =
        error instanceof Error ? error.message.slice(0, 200) : "Test selhal.";
    } finally {
      result.ms = Math.round(performance.now() - start);
      save(result);
      B(false);
    }
  }
  return (
    <fieldset disabled={busy || !enabled}>
      <p>
        {provider} · jednotlivé bezplatné testy s vestavěnými daty. U kódu se
        kontroluje struktura a obsah.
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
              {m.name}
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
      <button disabled={!model} onClick={() => void run()}>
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
          <p>{r.assessment}</p>
        </article>
      ))}
    </fieldset>
  );
}
