import { free } from "./core";
import { readJson } from "./transport";
import { z } from "zod";
const endpoints = {
  OpenRouter: "https://openrouter.ai/api/v1/",
  Gemini: "https://generativelanguage.googleapis.com/v1beta/openai/",
  Groq: "https://api.groq.com/openai/v1/",
  Cerebras: "https://api.cerebras.ai/v1/",
  NVIDIA: "https://integrate.api.nvidia.com/v1/",
  Ollama: "http://127.0.0.1:11434/v1/",
  LMStudio: "http://127.0.0.1:1234/v1/",
  OpenAI: "https://api.openai.com/v1/",
  Custom: "",
};
export function providers() {
  return Object.entries(endpoints).map(([name, url]) => {
    const env = name.toUpperCase(),
      key = process.env[env + "_API_KEY"];
    const local = name === "Ollama" || name === "LMStudio",
      custom = name === "Custom";
    const base = custom ? process.env.CUSTOM_BASE_URL || "" : url;
    const enabled =
      process.env[env + "_DISABLED"] !== "1" &&
      (local ? process.env[env + "_ENABLED"] === "1" : !!key) &&
      !!base;
    return { name, key, enabled, local, base: base.replace(/\/*$/, "/"), env };
  });
}
type Provider = ReturnType<typeof providers>[number];
export function headers(p: Provider): Record<string, string> {
  return p.key
    ? { Authorization: "Bearer " + p.key }
    : p.name === "Ollama"
      ? { Authorization: "Bearer ollama" }
      : {};
}
const modelInfo = z.object({
  id: z.string(),
  name: z.string().optional(),
  context_length: z.number().nullish(),
  pricing: z.record(z.string(), z.union([z.number(), z.string()])).nullish(),
  top_provider: z
    .object({ max_completion_tokens: z.number().nullish() })
    .nullish(),
  supported_parameters: z.array(z.string()).nullish(),
  architecture: z
    .object({ input_modalities: z.array(z.string()).optional() })
    .nullish(),
});
export async function catalog(p: Provider) {
  const router = p.name === "OpenRouter";
  if (!p.enabled && !router) throw Error("Poskytovatel není připojen.");
  const url = new URL(p.base);
  if (
    !p.local &&
    (url.protocol !== "https:" ||
      url.password ||
      url.username ||
      url.search ||
      url.hash)
  )
    throw Error("Použij HTTPS adresu API bez přihlašovacích údajů.");
  const r = await fetch(p.base + "models", {
    redirect: "error",
    headers: router ? {} : headers(p),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const { data } = await readJson(r, "Katalog " + p.name);
  if (!Array.isArray(data)) throw Error("Neplatný katalog.");
  return data.flatMap((raw) => {
    const entry = modelInfo.safeParse(raw);
    if (!entry.success) return [];
    const m = entry.data;
    // A local endpoint may list more models than the administrator approved.
    // Only explicitly allowed local model IDs qualify for FREE ONLY.
    if (
      p.local &&
      (!process.env[p.env + "_LOCAL_MODELS"]
        ?.split(",")
        .map((x) => x.trim())
        .includes(m.id) ||
        /cloud/i.test(m.id))
    )
      return [];
    return [
      {
        id: m.id,
        name: m.name || m.id,
        provider: p.name,
        pricing: router ? m.pricing || {} : {},
        context_length: m.context_length || 0,
        max: m.top_provider?.max_completion_tokens || undefined,
        params: m.supported_parameters || [],
        vision: m.architecture?.input_modalities?.includes("image") === true,
        free: p.local || (router && free(m.pricing || {})),
      },
    ];
  });
}
