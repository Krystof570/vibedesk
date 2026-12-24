import { free } from "./core";
import { readJson, ResponseError, retryDelay } from "./transport";
import { z } from "zod";
import { BlockList, isIPv4 } from "node:net";
import type { PersonalProvider, ProviderCredential } from "./app/api/provider-session";
import { verifierToken } from "./app/api/google-verification";
const endpoints = {
  OpenRouter: "https://openrouter.ai/api/v1/",
  Anthropic: "https://api.anthropic.com/v1/",
  Gemini: "https://generativelanguage.googleapis.com/v1beta/openai/",
  Groq: "https://api.groq.com/openai/v1/",
  Cerebras: "https://api.cerebras.ai/v1/",
  Cloudflare: "https://api.cloudflare.com/client/v4/accounts/",
  NVIDIA: "https://integrate.api.nvidia.com/v1/",
  Ollama: "http://127.0.0.1:11434/v1/",
  LMStudio: "http://127.0.0.1:1234/v1/",
  LlamaCpp: "http://127.0.0.1:11435/v1/",
  OpenAI: "https://api.openai.com/v1/",
  Custom: "",
};
export const localProvider = z.enum(["Ollama", "LMStudio", "LlamaCpp"]);
export type LocalProvider = z.infer<typeof localProvider>;
export const localModelId = z.string().regex(/^[A-Za-z0-9._:/-]{1,140}$/).refine((id) => !/cloud/i.test(id));
const usableLocal = (id: string) => localModelId.safeParse(id).success;
const privateAddresses = new BlockList();
for (const [network, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) privateAddresses.addSubnet(network, bits, "ipv4");
export function providers(
  own: Partial<Record<PersonalProvider, ProviderCredential>> = {},
  share = true,
  activeLocal: Partial<Record<LocalProvider, string>> = {},
) {
  return Object.entries(endpoints).map(([name, url]) => {
    const env = name.toUpperCase(),
      personal = own[name as PersonalProvider],
      key = personal?.key ?? (share ? process.env[env + "_API_KEY"] : undefined);
    const local = localProvider.safeParse(name).success,
      custom = name === "Custom";
    const base = name === "Cloudflare"
      ? personal?.account && /^[a-f0-9]{32}$/.test(personal.account) ? url + personal.account + "/ai/v1/" : ""
      : custom ? process.env.CUSTOM_BASE_URL || "" : url;
    const localModels = (process.env[env + "_LOCAL_MODELS"] ?? "").split(",").map((id) => id.trim()).filter(usableLocal);
    const chosen = activeLocal[name as LocalProvider];
    if (chosen) localModels.push(chosen);
    const enabled =
      process.env[env + "_DISABLED"] !== "1" &&
      (local ? !!chosen || (share && process.env[env + "_ENABLED"] === "1") : !!key) &&
      !!base;
    return {
      name, key, enabled, local, localModels, base: base.replace(/\/*$/, "/"), env,
      generationBlocked: !local && name !== "OpenRouter" && name !== "Gemini",
      source: personal ? "session" as const : "server" as const,
      resource: personal?.resource ?? process.env.GEMINI_KEY_RESOURCE,
    };
  });
}
export type Provider = ReturnType<typeof providers>[number];

const geminiFreeModels = new Set([
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
  "gemini-4-hydrogen",
]);

const geminiModels = z.object({
  models: z.array(z.object({
    name: z.string().regex(/^models\/[\w.-]+$/),
    displayName: z.string().optional(),
    inputTokenLimit: z.number().int().positive(),
    outputTokenLimit: z.number().int().positive(),
    supportedGenerationMethods: z.array(z.string()),
  })),
});

// Cloud Billing must describe the project owning this exact key. Checking a
// separately configured project ID could authorize a key from a billed project.
async function geminiBillingDisabled(key: string, resource = "") {
  const match = /^(projects\/\d+)\/locations\/global\/keys\/[\w-]+$/.exec(resource);
  if (!match) return false;
  const token = await verifierToken();
  if (!token) return false;
  const options = {
    redirect: "error",
    cache: "no-store",
    headers: { Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(8000),
  } as const;
  try {
    const binding = z.object({ keyString: z.string() }).parse(await readJson(
      await fetch("https://apikeys.googleapis.com/v2/" + resource + "/keyString", options),
      "Ověření projektu Gemini",
    ));
    if (binding.keyString !== key) return false;
    const billing = z.object({
      projectId: z.string().min(1),
      billingEnabled: z.boolean(),
      billingAccountName: z.string().optional(),
    }).parse(await readJson(await fetch(
      "https://cloudbilling.googleapis.com/v1/" + match[1] + "/billingInfo",
      options,
    ), "Ověření fakturace Gemini"));
    return billing.billingEnabled === false && !billing.billingAccountName;
  } catch {
    // Unknown, expired, missing permission, or malformed is never free.
    return false;
  }
}

async function geminiCatalog(key: string, resource?: string) {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
    {
      redirect: "error",
      headers: { "x-goog-api-key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    },
  ).catch(() => undefined);
  if (!response?.ok) {
    await response?.body?.cancel().catch(() => {});
    throw new ResponseError(
      response?.status === 401 || response?.status === 403
        ? "Gemini odmítlo klíč nebo nemá přístup k projektu."
        : "Katalog Gemini je nedostupný. Zkontroluj stav projektu v AI Studiu.",
      response?.status ?? 502,
      response ? retryDelay(response.headers.get("retry-after")) : 0,
    );
  }
  const { models } = geminiModels.parse(await readJson(response, "Katalog Gemini"));
  const verified = await geminiBillingDisabled(key, resource);
  return models.filter((model) =>
    model.supportedGenerationMethods.includes("generateContent"),
  ).map((model) => {
    const id = model.name.slice("models/".length);
    const listed = geminiFreeModels.has(id);
    const free = listed && verified;
    return {
      id,
      name: model.displayName || id,
      provider: "Gemini",
      pricing: free ? { prompt: 0, completion: 0 } : {} as Record<string, number>,
      context_length: model.inputTokenLimit,
      max: model.outputTokenLimit,
      params: listed ? ["max_tokens", "response_format", "structured_outputs"] : [],
      vision: listed,
      free,
    };
  });
}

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
  meta: z.object({ n_ctx: z.number().int().positive().optional() }).optional(),
  remote_host: z.string().nullish(),
  remote_model: z.string().nullish(),
});
async function compatibleCatalog(p: Provider, probe = false) {
  const router = p.name === "OpenRouter";
  if (!p.enabled && !router && !probe) throw Error("Poskytovatel není připojen.");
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
  if (p.name === "Custom" && (!isIPv4(url.hostname) || privateAddresses.check(url.hostname, "ipv4")))
    throw Error("Vlastní vzdálený katalog vyžaduje veřejnou IPv4 adresu a platný HTTPS certifikát.");
  const r = await fetch(p.base + "models", {
    redirect: "error",
    headers: router ? {} : headers(p),
    cache: "no-store",
    signal: AbortSignal.timeout(p.local ? 4000 : 15000),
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
      (!usableLocal(m.id) || m.remote_host || m.remote_model ||
        (!probe && !p.localModels.includes(m.id)))
    )
      return [];
    return [
      {
        id: m.id,
        name: m.name || m.id,
        provider: p.name,
        pricing: router ? m.pricing || {} : {},
        context_length: m.context_length || (p.name === "LlamaCpp" ? m.meta?.n_ctx : 0) || 0,
        max: m.top_provider?.max_completion_tokens || undefined,
        params: m.supported_parameters || [],
        vision: m.architecture?.input_modalities?.includes("image") === true,
        free: (p.local && !probe) || (router && free(m.pricing || {})),
      },
    ];
  });
}
export async function discoverLocal(name: LocalProvider) {
  const service = providers({}, false).find((p) => p.name === name)!;
  if (process.env[service.env + "_DISABLED"] === "1") throw Error("Služba je vypnutá.");
  const models = await compatibleCatalog(service, true);
  return models.slice(0, 100).map(({ id, name, context_length }) => ({ id, name, context_length }));
}

const compatibleAdapter = {
  catalog: compatibleCatalog,
  requestOptions: () => ({}),
};
const adapters: Record<string, {
  catalog: typeof compatibleCatalog;
  verify?: (provider: Provider) => Promise<void>;
  requestOptions: (options: { max_tokens?: number; reasoning?: unknown }) => Record<string, unknown>;
}> = {
  OpenRouter: {
    ...compatibleAdapter,
    async verify(provider) {
      const response = await fetch(provider.base + "key", {
        headers: headers(provider),
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      z.object({ data: z.object({}) }).parse(await readJson(response, "OpenRouter"));
    },
    requestOptions: (options) => ({
      ...options,
      stream_options: { include_usage: true },
      provider: { max_price: { prompt: 0, completion: 0, request: 0 } },
    }),
  },
  Gemini: {
    catalog: (p) => geminiCatalog(p.key!, p.resource),
    requestOptions: ({ max_tokens }) => ({
      max_tokens,
      stream_options: { include_usage: true },
    }),
  },
  Anthropic: {
    async catalog(p) {
      const response = await fetch(p.base + "models?limit=100", {
        redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000),
        headers: { "x-api-key": p.key ?? "", "anthropic-version": "2023-06-01" },
      });
      const { data } = z.object({
        data: z.array(z.object({ id: z.string().min(1), display_name: z.string().optional() })),
      }).parse(await readJson(response, "Katalog Anthropic"));
      return data.map(({ id, display_name }) => ({
        id, name: display_name || id, provider: p.name, pricing: {}, context_length: 0,
        max: undefined, params: [], vision: false, free: false,
      }));
    },
    requestOptions: () => ({}),
  },
  Cloudflare: {
    ...compatibleAdapter,
    async catalog(p) {
      const endpoint = new URL("../models/search", p.base);
      endpoint.searchParams.set("task", "Text Generation");
      endpoint.searchParams.set("per_page", "100");
      const response = await fetch(endpoint, { headers: headers(p), redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000) });
      const { result } = z.object({ success: z.literal(true), result: z.array(z.object({
        name: z.string().min(1), description: z.string().optional(),
      })) }).parse(await readJson(response, "Cloudflare"));
      return result.map(({ name }) => ({ id: name, name, provider: p.name, pricing: {}, context_length: 0,
        max: undefined, params: [], vision: false, free: false }));
    },
  },
  NVIDIA: { ...compatibleAdapter, requestOptions: ({ max_tokens }) => ({ max_tokens }) },
  Groq: compatibleAdapter,
  LlamaCpp: {
    ...compatibleAdapter,
    requestOptions: ({ max_tokens }) => ({
      max_tokens,
      stream_options: { include_usage: true },
    }),
  },
};

export function adapter(provider: Provider) {
  return adapters[provider.name] ?? compatibleAdapter;
}

export async function catalog(provider: Provider) {
  if (!provider.enabled && provider.name !== "OpenRouter")
    throw Error("Poskytovatel není připojen.");
  return adapter(provider).catalog(provider);
}

export async function testProvider(provider: Provider) {
  await adapter(provider).verify?.(provider);
  const models = await catalog(provider);
  const count = models.filter((model) => model.free).length;
  const note = provider.name === "NVIDIA"
    ? "Katalog NVIDIA načten (" + models.length + "). Je veřejný. Platnost klíče a přístup k modelu potvrdí až vývojový dotaz."
    : provider.name === "Cloudflare" ? "Katalog načten (" + models.length + "). Neprokazuje Workers Free. Generování je blokované."
    : count > 0 ? undefined : provider.name === "Gemini"
    ? "Klíč funguje. Bez ověření vypnuté fakturace a bezplatného modelu nelze generovat."
    : provider.name === "Groq"
      ? "Klíč funguje. API Groq neprokázalo bezplatný tarif tohoto účtu. Generování je blokované."
      : provider.name === "Anthropic"
        ? "Klíč funguje. Claude API používá vlastní účtování. V režimu FREE ONLY je dostupný katalog."
      : undefined;
  return { models: models.length, free: count, ...(note ? { note } : {}) };
}
