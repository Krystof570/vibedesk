import {
  boundedResponseText,
  media,
  ResponseError,
  retryDelay,
} from "../../transport";

export const unavailableModel =
  "Model je dočasně nedostupný. Zkus ho později nebo vyber bezplatnou alternativu.";

type ProviderError = {
  code?: unknown;
  status?: unknown;
  type?: unknown;
  message?: unknown;
  retryAfter?: unknown;
  retry_after?: unknown;
  metadata?: { raw?: unknown; headers?: unknown; retry_after?: unknown };
};

export function providerStatus(status: number, error?: ProviderError) {
  if (status !== 400) return status;
  const raw = error?.metadata?.raw;
  const detail = typeof raw === "string" ? raw : JSON.stringify(raw ?? "");
  return /DEGRADED\s+function cannot be invoked/i.test(detail) ||
    (/"DEGRADED"/i.test(detail) && /function cannot be invoked/i.test(detail))
    ? 503
    : status;
}

const freeDailyQuota =
  "Denní kvóta bezplatných modelů OpenRouteru je vyčerpaná. Pokračuj po jejím obnovení.";

// Use only fixed user-facing messages. Providers may echo credentials in metadata.
function limitReason(status: number, provider: string, error?: ProviderError) {
  if (status !== 429) return;
  const detail = [error?.message, error?.code, error?.type, error?.metadata?.raw]
    .filter((v) => typeof v === "string").join(" ").slice(0, 8000);
  if (/per[-_ ]day|daily|tokens per day|\b[rt]pd\b/i.test(detail))
    return provider === "OpenRouter" && /free[-_ ]models/i.test(detail)
      ? freeDailyQuota + " Změna klíče stejného účtu nepomůže."
      : "Služba hlásí denní limit. Zkontroluj čas obnovení kvóty účtu.";
  if (/per[-_ ]minute|\b[rt]pm\b/i.test(detail))
    return "Minutový limit požadavků nebo tokenů. Vyčkej na obnovení a zkrať kontext.";
  if (/upstream|provider is rate|model is rate/i.test(detail))
    return "Limit konkrétního provozovatele modelu. Počkej nebo zvol jiný model.";
  if (/overload|capacity|too busy/i.test(detail))
    return "Služba je přetížená. Zkus to později nebo použij místní model.";
  if (/quota|insufficient_quota|credits exhausted/i.test(detail))
    return "Služba hlásí vyčerpanou kvótu. Zkontroluj limity účtu, další pokusy jsou pozastavené.";
  return "Služba omezila počet požadavků (429). Přesný důvod nesdělila. Zkontroluj limity účtu.";
}

function quotaResetDelay(headers: Headers, error?: ProviderError) {
  const values = error?.metadata?.headers;
  const embedded =
    values && typeof values === "object"
      ? Object.entries(values).find(
          ([name]) => name.toLowerCase() === "x-ratelimit-reset",
        )?.[1]
      : undefined;
  for (const value of [headers.get("x-ratelimit-reset"), embedded]) {
    const raw = typeof value === "number" ? String(value) : value;
    if (typeof raw !== "string" || !/^\d{10}(?:\d{3})?$/.test(raw)) continue;
    const time = Number(raw) * (raw.length === 10 ? 1000 : 1);
    const remaining = time - Date.now();
    if (remaining > 0 && remaining <= 86400000) return remaining;
  }
  return 0;
}

function providerRetryDelay(headers: Headers, error?: ProviderError) {
  const metadata = error?.metadata?.headers;
  const embeddedHeader =
    metadata && typeof metadata === "object"
      ? Object.entries(metadata).find(
          ([name]) => name.toLowerCase() === "retry-after",
        )?.[1]
      : undefined;
  return Math.max(
    ...[
      headers.get("retry-after"),
      embeddedHeader,
      error?.retryAfter,
      error?.retry_after,
      error?.metadata?.retry_after,
    ].map((value) =>
      retryDelay(
        typeof value === "number" && Number.isSafeInteger(value) && value >= 0
          ? String(value)
          : value,
      ),
    ),
  );
}

export function streamProviderFailure(
  response: Response,
  error: ProviderError,
  provider = "",
) {
  const code = [error.code, error.status]
    .map((value) =>
      typeof value === "number" || typeof value === "string"
        ? Number(value)
        : NaN,
    )
    .find((value) => Number.isInteger(value) && value >= 400 && value <= 599);
  const limited = [error.code, error.type].some(
    (value) => value === "rate_limit_exceeded" || value === "rate_limit_error",
  );
  const status = providerStatus(code ?? (limited ? 429 : 502), error);
  const limit = limitReason(status, provider, error);
  const wait = Math.max(
    providerRetryDelay(response.headers, error),
    limit && provider === "OpenRouter" ? quotaResetDelay(response.headers, error) : 0,
  );
  return {
    status,
    ...(wait ? { retryAfter: String(Math.ceil(wait / 1000)) } : {}),
    message: limit ?? (status === 503
        ? unavailableModel
        : "Poskytovatel přerušil generování. Zkontroluj dostupnost modelu."),
  };
}

export async function providerFailure(response: Response, provider: string) {
  let status = response.status;
  let upstreamError: ProviderError | undefined;
  const contentType = media(response);
  // OpenRouter may wrap a temporary provider outage in a 400.
  if (
    ((provider === "OpenRouter" && status === 400) || status === 429) &&
    (contentType === "application/json" || contentType.endsWith("+json"))
  ) {
    try {
      const { error } = JSON.parse(await boundedResponseText(response, 16000));
      upstreamError = error;
      status = providerStatus(status, upstreamError);
    } catch {
      // Keep the HTTP status when the provider's error body is missing or malformed.
    }
  } else {
    void response.body?.cancel().catch(() => {});
  }

  const limit = limitReason(status, provider, upstreamError);
  const reason = limit || (
        {
          400: "Model odmítl požadavek. Zkus menší kontext nebo jiný model.",
          401: "Poskytovatel odmítl API klíč.",
          402: "Účet nebo model nemá potřebný kredit.",
          403: "Poskytovatel zamítl přístup k modelu.",
          404: "Model už není dostupný na této trase.",
          429: "Poskytovatel omezil počet požadavků.",
          503: unavailableModel,
          504: "Poskytovatel neodpověděl včas.",
        } as Record<number, string>
      )[status] || "Požadavek u poskytovatele selhal.";

  return new ResponseError(
    provider + " " + status + " • " + reason,
    status,
    Math.max(
      providerRetryDelay(response.headers, upstreamError),
      limit && provider === "OpenRouter" ? quotaResetDelay(response.headers, upstreamError) : 0,
    ),
  );
}
