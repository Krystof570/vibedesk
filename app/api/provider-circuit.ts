import { createHash } from "node:crypto";
import { ResponseError } from "../../transport";
import type { Provider } from "../../providers";

const states = new Map<string, { count: number; until: number; status: number }>();

function id(service: Provider, model?: string) {
  const fingerprint = service.key
    ? createHash("sha256").update(service.key).digest("base64url")
    : "local";
  return JSON.stringify([service.name, fingerprint, model ?? ""]);
}

export function checkCircuit(service: Provider, model?: string) {
  for (const key of [id(service), ...(model ? [id(service, model)] : [])]) {
    const state = states.get(key);
    const wait = (state?.until ?? 0) - Date.now();
    if (state && wait > 0) {
      throw new ResponseError(
        service.name + " je dočasně pozastaven. Zkus pokračovat později.",
        state.status,
        wait,
      );
    }
  }
}

export function recordCircuit(service: Provider, model: string | undefined, failure?: ResponseError) {
  if (!failure) {
    states.delete(id(service, model));
    return;
  }
  if (![401, 402, 403, 404, 408, 429, 500, 502, 503, 504].includes(failure.status)) return;
  const account = [401, 402, 403].includes(failure.status) ||
    (failure.status === 429 && failure.retryAfter > 0) || !model;
  const key = id(service, account ? undefined : model);
  const now = Date.now();
  if (states.size >= 256)
    for (const [entry, state] of states)
      if (state.until + 600000 <= now) states.delete(entry);
  if (states.size >= 256 && !states.has(key)) states.delete(states.keys().next().value!);
  const previous = states.get(key);
  const count = previous && previous.until + 600000 > now ? previous.count + 1 : 1;
  const base = failure.status === 429 ? 30000 : account ? 60000 : 15000;
  const backoff = Math.min(600000, base * 2 ** Math.min(count - 1, 6));
  const until = now + Math.max(failure.retryAfter, backoff * (1 + Math.random() / 4));
  states.set(key, { count, status: failure.status, until: Math.max(previous?.until ?? 0, until) });
}
