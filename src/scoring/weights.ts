import type { RiskWeights } from "../core/config.js";

/** Normalize weights to sum to 1 when possible. */
export function normalizeWeights(w: RiskWeights): RiskWeights {
  const sum = w.hallucination + w.injection + w.grounding;
  if (sum <= 0) {
    return { hallucination: 1 / 3, injection: 1 / 3, grounding: 1 / 3 };
  }
  return {
    hallucination: w.hallucination / sum,
    injection: w.injection / sum,
    grounding: w.grounding / sum,
  };
}
