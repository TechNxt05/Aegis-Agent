import { describe, expect, it } from "vitest";
import { aggregateRisk } from "../src/scoring/riskEngine.js";
import { DEFAULT_THRESHOLDS, DEFAULT_WEIGHTS } from "../src/core/config.js";

describe("aggregateRisk", () => {
  it("blends categories with weights", () => {
    const agg = aggregateRisk(
      {
        hallucination: 1,
        injection: 0,
        grounding: 0,
        custom: 0,
      },
      DEFAULT_WEIGHTS,
      DEFAULT_THRESHOLDS
    );
    expect(agg.riskScore).toBeCloseTo(0.45, 2);
    expect(agg.riskCategory).toBe("MEDIUM");
  });

  it("adds custom bump", () => {
    const agg = aggregateRisk(
      {
        hallucination: 0,
        injection: 0,
        grounding: 0,
        custom: 1,
      },
      DEFAULT_WEIGHTS,
      DEFAULT_THRESHOLDS,
      { customBlend: 0.2 }
    );
    expect(agg.riskScore).toBeCloseTo(0.2, 5);
  });
});
