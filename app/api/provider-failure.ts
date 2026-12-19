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
  const wait = providerRetryDelay(response.headers, error);
  return {
    status,
    ...(wait ? { retryAfter: String(Math.ceil(wait / 1000)) } : {}),
    message:
      status === 503
        ? unavailableModel
        : status === 429
          ? "Poskytovatel omezil počet požadavků (429). Pokračuj později."
          : "Poskytovatel přerušil generování. Zkontroluj dostupnost modelu.",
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

  const reason =
    (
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
    providerRetryDelay(response.headers, upstreamError),
  );
}
