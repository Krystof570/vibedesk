import { media, readJson } from "./transport";
export async function request(
  action: string,
  data: object = {},
  signal?: AbortSignal,
) {
  const headers = action === "chat" ? new AbortController() : undefined;
  const timeout = headers?.signal ?? AbortSignal.timeout(action === "status" ? 7000 : 45000);
  const timer = headers && setTimeout(
    () => headers.abort(new DOMException("Server neodpověděl včas.", "TimeoutError")),
    45000,
  );
  try {
    const r = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...data }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!r.ok || (action === "chat" && media(r) !== "text/event-stream")) {
      await readJson(r, "VibeDesk", true);
      throw Error("Chat očekával stream SSE. Server vrátil JSON.");
    }
    return r;
  } finally {
    clearTimeout(timer);
  }
}
export async function api(
  action: string,
  data: object = {},
  signal?: AbortSignal,
) {
  const value = await readJson(
    await request(action, data, signal),
    "VibeDesk",
    true,
  );
  if (
    action === "models" &&
    (!Array.isArray(value) ||
      value.some(
        (entry) =>
          !entry ||
          typeof entry.id !== "string" ||
          typeof entry.name !== "string" ||
          typeof entry.free !== "boolean" ||
          !Number.isFinite(entry.context_length) ||
          (entry.params !== undefined &&
            (!Array.isArray(entry.params) ||
              entry.params.some((p: unknown) => typeof p !== "string"))),
      ))
  )
    throw Error("Server vrátil neplatný katalog modelů.");
  return value;
}
export function download(name: string, data: Blob | string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    typeof data === "string" ? new Blob([data]) : data,
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const noticeEvent = "vibedesk:notice";

export function notify(message: string) {
  window.dispatchEvent(
    new CustomEvent(noticeEvent, { detail: message.slice(0, 400) }),
  );
}

export function listenForNotice(listener: (message: string) => void) {
  const receive = (event: Event) =>
    listener((event as CustomEvent<string>).detail);
  window.addEventListener(noticeEvent, receive);
  return () => window.removeEventListener(noticeEvent, receive);
}

export async function attempt(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (error) {
    notify(
      error instanceof Error && error.name === "TimeoutError"
        ? "Server neodpověděl včas. Zkontroluj stav operace před opakováním."
        : error instanceof Error
          ? error.message
          : String(error),
    );
  }
}
