import { ResponseError } from "../../transport";

export async function readRequestBody(
  req: Request,
  limit: number,
): Promise<unknown> {
  const hint = req.headers.get("content-length");
  if (hint !== null && Number(hint) > limit)
    throw new ResponseError("Příliš velký požadavek", 413);
  if (!req.body) throw new ResponseError("Chybí tělo požadavku", 400);
  const reader = req.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) return JSON.parse(text + decoder.decode());
      size += chunk.value.byteLength;
      if (size > limit) throw new ResponseError("Příliš velký požadavek", 413);
      text += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
