/**
 * Lightweight, dependency-free token estimator for 24K budgeting.
 *
 * It is a deterministic heuristic (CJK glyphs ≈ 1 token, other text ≈ 4
 * characters/token), NOT a claim of exact Qwen tokenizer counts. The engine
 * uses it for budgets and regression tests; production hosts may substitute
 * a model-specific tokenizer when surfacing telemetry.
 */

const CJK_RE = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/u;

export function estimateTokens(text: string): number {
  if (!text) return 0;
  let cjk = 0;
  let other = 0;
  for (const ch of text) {
    if (CJK_RE.test(ch)) cjk += 1;
    else other += 1;
  }
  return Math.ceil(cjk + other / 4);
}

/** Collapse whitespace for compact prompts and labels. */
export function compactWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Clip by Unicode code points (not UTF-16 units) so emoji are not split. */
export function clipText(text: string, maxChars: number): string {
  const normalized = compactWhitespace(text);
  const chars = Array.from(normalized);
  if (chars.length <= maxChars) return normalized;
  return `${chars.slice(0, Math.max(0, maxChars - 1)).join('')}…`;
}

/**
 * Trim a single-line action summary to a hard token budget, adding an ellipsis
 * only when it stays inside the budget.
 */
export function truncateToTokenBudget(text: string, budget: number): string {
  const normalized = compactWhitespace(text);
  if (budget <= 0) return '';
  if (estimateTokens(normalized) <= budget) return normalized;

  const ellipsis = '…';
  if (estimateTokens(ellipsis) > budget) return '';

  const chars = Array.from(normalized);
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = `${chars.slice(0, mid).join('').trimEnd()}${ellipsis}`;
    if (estimateTokens(candidate) <= budget) lo = mid;
    else hi = mid - 1;
  }
  return `${chars.slice(0, lo).join('').trimEnd()}${ellipsis}`;
}

/** Format a token count for compact prompt headers. */
export function formatTokenCount(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}
