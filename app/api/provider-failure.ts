import {
  boundedResponseText,
  media,
  ResponseError,
  retryDelay,
} from "../../transport";

export const unavailableModel =
  "Model je dočasně nedostupný. Zkus ho později nebo vyber bezplatnou alternativu.";

export function providerStatus(
  status: number,
  error?: { metadata?: { raw?: unknown } },
) {
  const raw = error?.metadata?.raw;
  return status === 400 &&
    typeof raw === "string" &&
    /DEGRADED function cannot be invoked/i.test(raw)
    ? 503
    : status;
}

export async function providerFailure(response: Response, provider: string) {
  let status = response.status;
  const wait = retryDelay(response.headers.get("retry-after"));
  // OpenRouter may wrap a temporary provider outage in a 400.
  if (
    provider === "OpenRouter" &&
    status === 400 &&
    media(response) === "application/json"
  ) {
    try {
      const { error } = JSON.parse(await boundedResponseText(response, 16000));
      status = providerStatus(status, error);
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
    wait,
  );
}
