import { request } from "../client";
import { events, ResponseError, retryDelay } from "../transport";
import type { Model } from "../studio";

export type Candidate = { provider: string; id: string; model?: Model };

export function transientFailure(error: unknown) {
  return error instanceof ResponseError
    ? !error.deskLimit && [401, 402, 403, 404, 408, 429, 500, 502, 503, 504].includes(error.status)
    : error instanceof TypeError || (error instanceof Error && error.name === "TimeoutError");
}

export async function* routedEvents(
  candidates: Candidate[],
  signal: AbortSignal,
  payload: (candidate: Candidate, index: number) => object,
  failed: (error: unknown) => void,
) {
  const unique = candidates.filter((v, i) => candidates.findIndex((entry) =>
    entry.provider === v.provider && entry.id === v.id) === i).slice(0, 3);
  for (const [index, candidate] of unique.entries()) {
    signal.throwIfAborted();
    const data = payload(candidate, index);
    try {
      const response = await request("chat", { ...data, model: candidate.id, provider: candidate.provider }, signal);
      if (!response.body) throw new ResponseError("Prázdný stream.");
      for await (const event of events(response.body, 45000)) {
        if (event.error)
          throw new ResponseError(
            event.error.message || "Poskytovatel přerušil odpověď.",
            Number.isInteger(event.error.status) ? event.error.status : 502,
            retryDelay(event.error.retryAfter),
          );
        yield event;
      }
      return;
    } catch (error) {
      if (signal.aborted || index + 1 >= unique.length || !transientFailure(error))
        throw error;
      failed(error);
    }
  }
}
