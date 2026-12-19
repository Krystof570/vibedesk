import { events, media, ResponseError, readJson } from "../../transport";
import { providerStatus, unavailableModel } from "./provider-failure";

export function relay(
  upstream: Promise<Response>,
  controller: AbortController,
  signal: AbortSignal,
  seconds = 270,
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
            send({
              error: {
                message: e instanceof Error ? e.message : "Chyba služby.",
                status: response.status,
                retryAfter: response.headers.get("retry-after"),
              },
            });
          }
          return;
        }
        if (media(response) !== "text/event-stream" || !response.body)
          throw new ResponseError("Poskytovatel neposlal stream SSE.");
        const remaining = response.headers.get("x-ratelimit-remaining");
        if (remaining) send({ remaining });
        for await (const event of events(response.body)) {
          if (event.error) {
            const status = providerStatus(
              Number(event.error.code),
              event.error,
            );
            send({
              error: {
                status:
                  Number.isInteger(status) && status >= 400 && status <= 599
                    ? status
                    : 502,
                message:
                  status === 503
                    ? unavailableModel
                    : status === 429
                      ? "Poskytovatel omezil počet požadavků (429). Pokračuj později."
                      : "Poskytovatel přerušil generování. Zkontroluj dostupnost modelu.",
              },
            });
            return;
          }
          const choice = event.choices?.[0];
          const delta = choice?.delta;
          send({
            model: event.model,
            usage: event.usage,
            thinking: !!(delta?.reasoning || delta?.reasoning_details),
            choices: choice
              ? [
                  {
                    finish_reason: choice.finish_reason,
                    native_finish_reason: choice.native_finish_reason,
                    delta: { content: delta?.content },
                  },
                ]
              : [],
          });
        }
        write("data: [DONE]\n\n");
      } catch (e) {
        if (!cancelled)
          send({
            error: {
              message:
                signal.aborted && signal.reason?.name === "TimeoutError"
                  ? "Časový limit serveru (" + seconds + " s)."
                  : e instanceof TypeError
                    ? "Přerušeno spojení s poskytovatelem."
                    : e instanceof Error
                      ? e.message
                      : "Chyba přenosu.",
            },
          });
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
