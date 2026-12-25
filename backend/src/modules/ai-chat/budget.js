/**
 * QLDA-33: monthly spending guard for the LLM API (LLM_SPENDING_LIMIT_VND).
 * Cost = tokens × configured VND price per 1M tokens (prices change: set them from the current price list).
 * A request is refused BEFORE calling the model when its worst case (input estimate + max output) would pass
 * the limit. State is in memory per backend process and resets each month (Vietnam time) or on restart;
 * persistent accounting and the admin on/off switch belong to TV2 (WBS 1.12.2.2.4).
 */
const monthKey = ms => new Date(ms + 7 * 3600_000).toISOString().slice(0, 7);

export function createSpendingGuard({ limitVnd = 0, inputPricePer1M, outputPricePer1M, clock = Date.now }) {
  let month = monthKey(clock());
  let spent = 0;
  const cost = (input, output) => (input * inputPricePer1M + output * outputPricePer1M) / 1_000_000;
  const roll = () => { const now = monthKey(clock()); if (now !== month) { month = now; spent = 0; } };
  return {
    cost,
    /** limitVnd = 0 means "no limit". */
    allows(inputTokens, maxOutputTokens) {
      roll();
      return !limitVnd || spent + cost(inputTokens, maxOutputTokens) <= limitVnd;
    },
    record({ input = 0, output = 0 } = {}) { roll(); spent += cost(input, output); return spent; },
    snapshot() { roll(); return { month, spentVnd: Math.round(spent * 100) / 100, limitVnd }; },
  };
}

/** Rough token count for Vietnamese text (≈ 3 characters per token), used only for the pre-check. */
export const estimateTokens = text => Math.ceil(String(text ?? '').length / 3);
