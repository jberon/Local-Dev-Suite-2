/**
 * Canonical token-estimation utilities.
 *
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
 *
 * Other copies / variants in the codebase:
 *   - shared/schema/core.ts  — identical `/4` copy for shared/client code
 *     (can't import from server/)
 *   - server/services/context-pruning.service.ts — enhanced BPE-style class
 *     method with per-content-type heuristics and self-calibration
 */

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function estimateTokensTight(text: string): number {
  return Math.ceil(text.length / 3.5);
}
