/**
 * Estimates token count for a given text string.
 * Uses the common heuristic of ~4 characters per token for English text.
 * This is a fast approximation — actual tokenization varies by model.
 *
 * Two variants are provided because different parts of the codebase
 * historically used slightly different divisors:
 *   - `/4`   → conservative, used by schema helpers and simpler estimators
 *   - `/3.5` → tighter, used by LLM-facing services (cache, context, streaming)
 *
 * Prefer `estimateTokens` (the `/4` variant) for general use.
 * Use `estimateTokensTight` when a closer-to-real-tokeniser count is needed,
 * e.g. when computing cache keys or deciding whether a prompt fits a budget.
 */

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function estimateTokensTight(text: string): number {
  return Math.ceil(text.length / 3.5);
}
