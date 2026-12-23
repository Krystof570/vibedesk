export class ResponseError extends Error {
  constructor(
    message: string,
    readonly status = 502,
    readonly retryAfter = 0,
    readonly deskLimit = false,
  ) {
    super(message);
  }
}

export function retryDelay(value: unknown, now = Date.now()) {
  if (typeof value !== "string" || value.length > 40) return 0;
  const ms = /^\d+$/.test(value)
    ? Number(value) * 1000
    : Date.parse(value) - now;
  return Number.isFinite(ms)
    ? Math.min(24 * 60 * 60 * 1000, Math.max(0, ms))
    : 0;
}

export async function boundedResponseText(
  response: Response,
  limit = 8_000_000,
) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decode = new TextDecoder();
  let bytes = 0,
    text = "";
  try {
    for (;;) {
      const packet = await reader.read();
      if (packet.done) return text + decode.decode();
      bytes += packet.value.byteLength;
      if (bytes > limit)
        throw new ResponseError("Odpověď překročila povolenou velikost.");
      text += decode.decode(packet.value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function media(response: Response) {
  return (
    response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ||
    "bez typu"
  );
}
export async function readJson(
  response: Response,
  source: string,
  local = false,
) {
  const type = media(response);
  const raw = (await boundedResponseText(response)).trim();
  const status = response.status;
  const retryAfter = retryDelay(response.headers.get("retry-after"));
  const label = source + " (HTTP " + status + ", " + type + ")";
  if (type === "text/html" || raw.startsWith("<"))
    throw new ResponseError(
      label +
        " vrátil HTML místo dat. Obnov stránku a zkontroluj přihlášení nebo dostupnost služby.",
      response.ok ? 502 : status,
      retryAfter,
    );
  if (
    !raw ||
    !(type === "application/json" || type.endsWith("+json")) ||
    !/^[{[]/.test(raw)
  )
    throw new ResponseError(
      label + " nevrátil očekávaná data JSON.",
      response.ok ? 502 : status,
      retryAfter,
    );
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new ResponseError(
      label + " vrátil poškozený nebo neúplný JSON.",
      response.ok ? 502 : status,
      retryAfter,
    );
  }
  if (!response.ok) {
    const detail =
      local && typeof value.error === "string"
        ? value.error
        : status === 429
          ? "Limit požadavků. Zkus to později."
          : status === 401
            ? "Zkontroluj přihlášení a klíč."
            : "Požadavek se nezdařil.";
    throw new ResponseError(label + " • " + detail, status, retryAfter, local && value.code === "desk-limit");
  }
  return value;
}
export async function* events(body: ReadableStream<Uint8Array<ArrayBuffer>>, idleMs?: number) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "",
    data: string[] = [],
    frameSize = 0;
  try {
    for (;;) {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const { done, value } = await (
        idleMs === undefined ? reader.read() : Promise.race([
          reader.read(),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(new ResponseError(
              "Přenos se zastavil. Rozpracovanou odpověď můžeš obnovit.",
              504,
            )), idleMs);
          }),
        ]).finally(() => clearTimeout(timeout))
      );
      pending += value ?? "";
      if (pending.length > 2_000_000) throw Error("Příliš velká událost SSE.");
      const lines = pending.split(/\r?\n/);
      pending = done ? "" : lines.pop()!;
      if (done) lines.push("");
      for (const line of lines) {
        if (line === "") {
          if (data.length) {
            const payload = data.join("\n").trim();
            data = [];
            frameSize = 0;
            if (payload === "[DONE]") return;
            if (payload.startsWith("<"))
              throw Error("Server poslal HTML uvnitř streamu.");
            let event;
            try {
              event = JSON.parse(payload);
            } catch {
              throw Error(
                "Poškozená událost SSE. Zkontroluj uloženou část odpovědi.",
              );
            }
            if (!event || typeof event !== "object" || Array.isArray(event) ||
                (event.choices != null && !Array.isArray(event.choices)))
              throw Error("Neplatná událost SSE.");
            yield event;
          }
        } else if (line.startsWith("data:")) {
          frameSize += line.length + 1;
          if (frameSize > 2_000_000) throw Error("Příliš velká událost SSE.");
          data.push(line.slice(5).replace(/^ /, ""));
        } else if (line.trimStart().startsWith("<"))
          throw Error("Server poslal HTML místo streamu.");
      }
      if (done) throw new ResponseError("Přenos skončil před dokončením odpovědi.");
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
