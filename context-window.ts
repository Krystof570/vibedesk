// The provider tokenizer is unavailable in the browser. Use the same
// conservative allowance for routing, UI validation and server-side limits.
export const promptTokens = (characters: number, image = false) =>
  Math.ceil(characters / 2) + (image ? 2048 : 0);

export function outputRoom(contextLength: number | undefined, input: number) {
  return (contextLength || 32768) - input - 900;
}

export function sourceBudget(contextLength?: number) {
  return Math.min(18000, Math.max(1000, (contextLength || 16384) - 3200));
}
