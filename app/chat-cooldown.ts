export const modelCooldownKey = (provider: string, model: string) =>
  "model:" + provider + ":" + model;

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
