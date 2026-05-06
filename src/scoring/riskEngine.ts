import type { RiskThresholds, RiskWeights } from "../core/config.js";
import { riskToCategory } from "../core/config.js";
import type { RiskCategory } from "../core/types.js";
import { normalizeWeights } from "./weights.js";

export interface CategoryScores {
  hallucination: number;
  injection: number;
  grounding: number;
  custom: number;
}

export interface AggregateRisk {
  riskScore: number;
  riskCategory: RiskCategory;
  breakdown: {
    hallucination?: number;
    injection?: number;
    grounding?: number;
    custom?: number;
  };
}

/**
 * Weighted blend: w1*h + w2*i + w3*g, then optional additive bump for custom plugin detectors.
 */
export function aggregateRisk(
  scores: CategoryScores,
  weights: RiskWeights,
  thresholds: RiskThresholds,
  options?: {
    customBlend?: number;
    dynamicWeighting?: boolean;
    overrides?: Partial<RiskWeights>;
  }
): AggregateRisk {
  const baseWeights = {
    hallucination: options?.overrides?.hallucination ?? weights.hallucination,
    injection: options?.overrides?.injection ?? weights.injection,
    grounding: options?.overrides?.grounding ?? weights.grounding,
  };
  let w = normalizeWeights(baseWeights);
  const customBlend = options?.customBlend ?? 0.15;
  if (options?.dynamicWeighting) {
    const factor = 1 + Math.min(0.5, scores.injection * 0.5);
    w = normalizeWeights({
      hallucination: w.hallucination,
      injection: w.injection * factor,
      grounding: w.grounding,
    });
  }

  const core =
    w.hallucination * scores.hallucination +
    w.injection * scores.injection +
    w.grounding * scores.grounding;

  const riskScore = Math.min(1, core + scores.custom * customBlend);

  return {
    riskScore,
    riskCategory: riskToCategory(riskScore, thresholds),
    breakdown: {
      hallucination: scores.hallucination,
      injection: scores.injection,
      grounding: scores.grounding,
      ...(scores.custom > 0 ? { custom: scores.custom } : {}),
    },
  };
}
