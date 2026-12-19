export const previewLimits = { entries: 64, key: 128, bytes: 64000 };

export function previewEntries(value: unknown): [string, string][] | undefined {
  if (!Array.isArray(value) || value.length > previewLimits.entries) return;
  const keys = new Set<string>();
  let length = 0;
  for (const entry of value) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[0] !== "string" ||
      typeof entry[1] !== "string" ||
      entry[0].length > previewLimits.key ||
      keys.has(entry[0])
    )
      return;
    keys.add(entry[0]);
    length += entry[0].length + entry[1].length;
    if (length > previewLimits.bytes) return;
  }
  // Count escaping and UTF-8 bytes as well as the raw characters.
  if (
    new TextEncoder().encode(JSON.stringify(value)).length <=
    previewLimits.bytes
  )
    return value;
}

export const previewScope = (project: string, app: string) =>
  "vibedesk:preview:v1:" + JSON.stringify([project, app]);

export function readPreviewEntries(scope: string) {
  try {
    const raw = localStorage.getItem(scope);
    return raw && raw.length <= previewLimits.bytes
      ? (previewEntries(JSON.parse(raw)) ?? [])
      : [];
  } catch {
    return [];
  }
}
