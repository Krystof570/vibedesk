// Models often copy a source excerpt with different indentation or line endings.
// Re-anchor such a patch to the real source text, but only when exactly one
// place matches. Words and punctuation must still agree character for character.
export function anchorPatch(source: string, before: string, value: string) {
  if (source.includes(before)) return;
  const tokens = before.trim().split(/\s+/);
  if (tokens.join("").length < 8 || tokens.length > 2000) return;
  const pattern = new RegExp(
    tokens
      .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("\\s+"),
    "g",
  );
  const first = pattern.exec(source);
  if (!first) return;
  pattern.lastIndex = first.index + 1;
  if (pattern.exec(source)) return;
  // The matched span excludes outer whitespace, so the replacement must too.
  let next = value;
  if (/^\s/.test(before)) next = next.replace(/^\s+/, "");
  if (/\s$/.test(before)) next = next.replace(/\s+$/, "");
  return { before: first[0], value: next };
}
