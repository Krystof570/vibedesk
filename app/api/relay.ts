import { events, media, ResponseError, readJson, retryDelay } from "../../transport";
import { streamProviderFailure } from "./provider-failure";

export function relay(
  upstream: Promise<Response>,
  controller: AbortController,
  signal: AbortSignal,
  seconds = 270,
  provider = "",
  report: (failure?: ResponseError) => void = () => {},
  credential?: string,
) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(output) {
      let cancelled = false;
      const write = (text: string) => {
        if (!cancelled) output.enqueue(encoder.encode(text));
      };
      const send = (value: unknown) =>
        write("data: " + JSON.stringify(value) + "\n\n");
      const keepAlive = setInterval(() => write(": čekám\n\n"), 10000);
      controller.signal.addEventListener(
        "abort",
        () => {
          cancelled = true;
          clearInterval(keepAlive);
        },
        { once: true },
      );
      try {
        send({ phase: "connected" });
        write(": VibeDesk\n\n");
        const response = await upstream;
        if (!response.ok) {
          // A delayed upstream failure arrives after the SSE headers were sent.
          try {
            await readJson(response, "VibeDesk", true);
          } catch (e) {
            const wait = e instanceof ResponseError ? e.retryAfter : 0;
            send({
              error: {
                message: e instanceof Error ? e.message : "Chyba služby.",
                status: response.status,
                ...(wait ? { retryAfter: String(Math.ceil(wait / 1000)) } : {}),
              },
            });
          }
          return;
        }
        if (media(response) !== "text/event-stream" || !response.body)
          throw new ResponseError("Poskytovatel neposlal stream SSE.");
        const remaining = response.headers.get("x-ratelimit-remaining") ??
          response.headers.get("x-ratelimit-remaining-requests");
        if (remaining && /^\d{1,15}$/.test(remaining)) send({ remaining });
        let held = "";
        const guarded = credential && credential.length >= 12 ? credential : "";
        const safe = (value: unknown) =>
          typeof value === "string" && value.length <= 240 && (!guarded || !value.includes(guarded))
            ? value
            : undefined;
        const count = (value: unknown) =>
          typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
        for await (const event of events(response.body)) {
          if (event.error) {
            const failure = streamProviderFailure(response, event.error, provider);
            report(new ResponseError(failure.message, failure.status, retryDelay(failure.retryAfter)));
            send({
              error: failure,
            });
            return;
          }
          const choice = event.choices?.[0];
          const delta = choice?.delta;
          let text = typeof delta?.content === "string" ? held + delta.content : undefined;
          if (text !== undefined) {
            if (guarded && text.includes(guarded))
              throw new ResponseError("Poskytovatel vrátil citlivý údaj. Odpověď byla zastavena.");
            let keep = Math.min(guarded.length - 1, text.length);
            while (keep > 0 && !guarded.startsWith(text.slice(-keep))) keep--;
            held = keep > 0 ? text.slice(-keep) : "";
            if (keep > 0) text = text.slice(0, -keep);
          }
          send({
            model: safe(event.model),
            usage: event.usage ? {
              prompt_tokens: count(event.usage.prompt_tokens),
              completion_tokens: count(event.usage.completion_tokens),
              cost: count(event.usage.cost),
              completion_tokens_details: {
                reasoning_tokens: count(event.usage.completion_tokens_details?.reasoning_tokens),
              },
            } : undefined,
            thinking: !!(delta?.reasoning || delta?.reasoning_details),
            choices: choice
              ? [
                  {
                    finish_reason: safe(choice.finish_reason),
                    native_finish_reason: safe(choice.native_finish_reason),
                    delta: { content: text },
                  },
                ]
              : [],
          });
        }
        if (held) send({ choices: [{ delta: { content: held } }] });
        report();
        write("data: [DONE]\n\n");
      } catch (e) {
        if (!cancelled) {
          const timedOut = signal.aborted && signal.reason?.name === "TimeoutError";
          report(new ResponseError("Přenos od poskytovatele se přerušil.", timedOut ? 504 : 502));
          send({
            error: {
              status: timedOut ? 504 : 502,
              message:
                timedOut
                  ? "Časový limit serveru (" + seconds + " s)."
                  : e instanceof TypeError
                    ? "Přerušeno spojení s poskytovatelem."
                    : e instanceof Error
                      ? e.message
                      : "Chyba přenosu.",
            },
          });
        }
      } finally {
        clearInterval(keepAlive);
        if (!cancelled) output.close();
      }
    },
    cancel() {
      controller.abort();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
