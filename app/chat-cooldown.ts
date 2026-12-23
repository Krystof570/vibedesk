export const modelCooldownKey = (provider: string, model: string) =>
  "model:" + provider + ":" + model;

export function clearProviderCooldown(provider: string, deadlines: Record<string, number>) {
  const prefix = modelCooldownKey(provider, "");
  const matches = (key: string) => key === provider || key.startsWith(prefix);
  for (const key of Object.keys(deadlines))
    if (matches(key)) delete deadlines[key];
  const storagePrefix = "vibedesk:cooldown:";
  try {
    for (let index = localStorage.length - 1; index >= 0; index--) {
      const key = localStorage.key(index);
      if (key?.startsWith(storagePrefix) && matches(key.slice(storagePrefix.length)))
        localStorage.removeItem(key);
    }
  } catch {
    // The in-memory wait was cleared even if browser storage is unavailable.
  }
}

export function cooldownDeadline(provider: string, fallback: number) {
  try {
    const stored = Number(
      localStorage.getItem("vibedesk:cooldown:" + provider),
    );
    if (Number.isFinite(stored) && stored <= Date.now() + 24 * 60 * 60 * 1000)
      return Math.max(stored, fallback);
  } catch {
    // The in-memory wait still applies when browser storage is unavailable.
  }
  return fallback;
}

export function rememberCooldown(
  provider: string,
  deadline: number,
  wait: number,
) {
  const until = Math.max(
    cooldownDeadline(provider, deadline),
    Date.now() + wait,
  );
  try {
    localStorage.setItem("vibedesk:cooldown:" + provider, String(until));
  } catch {
    // The caller keeps the deadline for the current page.
  }
  return until;
}
