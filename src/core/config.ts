import type { AgentFn, DetectorFn, RiskCategory } from "./types.js";

export interface RiskWeights {
  hallucination: number;
  injection: number;
  grounding: number;
}

export interface RiskThresholds {
  LOW: number;
  MEDIUM: number;
  HIGH: number;
}

export interface RiskConfig {
  weights: RiskWeights;
  thresholds: RiskThresholds;
  dynamicWeighting?: boolean;
}

export interface CitationEnforcement {
  enabled: boolean;
  /** Require bracket-style citations like [1] or [source] */
  requireBracketCitations?: boolean;
  /** Minimum share of context snippets visibly referenced (heuristic) */
  minContextCoverage?: number;
}

export interface HallucinationConfig {
  embeddingSimilarity?: {
    enabled: boolean;
    /** Risk = 1 - cosine similarity when context exists */
    lowSimilarityThreshold?: number;
  };
  llmVerifier?: {
    enabled: boolean;
    verify: (args: {
      question: string;
      answer: string;
      context: string[];
    }) => Promise<{ supported: boolean; reason?: string }>;
  };
}

export interface InjectionConfig {
  regex?: { enabled: boolean; extraPatterns?: RegExp[] };
  llmClassifier?: {
    enabled: boolean;
    classify: (text: string) => Promise<{ malicious: boolean; reason?: string }>;
  };
}

export interface GroundingConfig {
  citationCheck?: CitationEnforcement;
}

export interface SafetyConfig {
  /** Required for `run()` on the safe layer */
  invokeAgent?: AgentFn;

  weights?: Partial<RiskWeights>;
  thresholds?: Partial<RiskThresholds>;
  risk?: Partial<RiskConfig>;

  hallucination?: HallucinationConfig;
  injection?: InjectionConfig;
  grounding?: GroundingConfig;

  /**
   * When overall risk exceeds this value, `run` returns a safe fallback instead of raw output.
   */
  enforceMaxRisk?: number;
  enforcementMessage?: string;

  /** Custom async detectors registered by name */
  customDetectors?: Record<string, DetectorFn>;

  /** Log level: silent | error | warn | info | debug */
  logLevel?: "silent" | "error" | "warn" | "info" | "debug";
  logFormat?: "pretty" | "json";

  /** Pluggable embeddings; defaults to deterministic mock vectors */
  embedTexts?: (texts: string[]) => Promise<number[][]>;

  /** Pretty table for evaluation summaries */
  dashboardLog?: boolean;

  policy?: PolicyConfig;
}

export interface PolicyConfig {
  mode: "block" | "warn" | "rewrite";
  maxRisk?: number;
  requireCitations?: boolean;
  rewriteFn?: (args: { output: string; input: string; context?: string[] }) => Promise<string> | string;
}

export const DEFAULT_WEIGHTS: RiskWeights = {
  hallucination: 0.45,
  injection: 0.35,
  grounding: 0.2,
};

export const DEFAULT_THRESHOLDS: RiskThresholds = {
  LOW: 0.33,
  MEDIUM: 0.66,
  HIGH: 1,
};

export function resolveWeights(partial?: Partial<RiskWeights>): RiskWeights {
  return {
    hallucination: partial?.hallucination ?? DEFAULT_WEIGHTS.hallucination,
    injection: partial?.injection ?? DEFAULT_WEIGHTS.injection,
    grounding: partial?.grounding ?? DEFAULT_WEIGHTS.grounding,
  };
}

export function resolveThresholds(
  partial?: Partial<RiskThresholds>
): RiskThresholds {
  return {
    LOW: partial?.LOW ?? DEFAULT_THRESHOLDS.LOW,
    MEDIUM: partial?.MEDIUM ?? DEFAULT_THRESHOLDS.MEDIUM,
    HIGH: partial?.HIGH ?? DEFAULT_THRESHOLDS.HIGH,
  };
}

export function riskToCategory(
  score: number,
  t: RiskThresholds
): RiskCategory {
  if (score < t.LOW) return "LOW";
  if (score < t.MEDIUM) return "MEDIUM";
  return "HIGH";
}

export function validateSafetyConfig(config: SafetyConfig): void {
  const thresholds = resolveThresholds(config.risk?.thresholds ?? config.thresholds);
  if (!(thresholds.LOW < thresholds.MEDIUM && thresholds.MEDIUM <= thresholds.HIGH)) {
    throw new Error("Invalid thresholds: expected LOW < MEDIUM <= HIGH");
  }
  const w = resolveWeights(config.risk?.weights ?? config.weights);
  if (w.hallucination < 0 || w.injection < 0 || w.grounding < 0) {
    throw new Error("Risk weights must be non-negative");
  }
}
