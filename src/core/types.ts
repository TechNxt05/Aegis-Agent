/**
 * Shared types for aegis-agent.
 * All detector scores are **risk** in [0, 1]: higher means more concern.
 */

import type { Logger } from "../utils/logger.js";

export type RiskCategory = "LOW" | "MEDIUM" | "HIGH";

export interface AgentInput {
  input: string;
  context?: string[];
  metadata?: Record<string, unknown>;
}

export interface SafeResponse {
  output: string;
  riskScore: number;
  /** New preferred field name for UX/API */
  riskLevel: RiskCategory;
  /** Backward-compatible alias */
  riskCategory: RiskCategory;
  flags: string[];
  breakdown: {
    hallucination?: number;
    injection?: number;
    grounding?: number;
    custom?: number;
  };
  explanations: string[];
  rawDetections?: Record<string, DetectionResult>;
  /** When enforcement blocks the response, original model output may appear here. */
  blocked?: boolean;
  blockReason?: string;
  warnings?: string[];
}

export interface DetectionResult {
  /** Risk contribution in [0, 1]. */
  score: number;
  flagged: boolean;
  /** Mandatory human-readable explanation from detector. */
  reason: string;
  details?: Record<string, unknown>;
}

export type AgentFn = (input: AgentInput) => Promise<string>;

export interface DetectorContext {
  embedTexts: (texts: string[]) => Promise<number[][]>;
  log: Logger;
  metadata?: Record<string, unknown>;
}

/**
 * Async detector: inspects (input, output) and returns a risk score.
 */
export type DetectorFn = (
  input: AgentInput,
  output: string,
  ctx: DetectorContext
) => Promise<DetectionResult>;

export interface RegisteredDetector {
  name: string;
  /** Category drives aggregation into breakdown.hallucination | injection | grounding | custom */
  category: DetectorCategory;
  enabled?: boolean;
  priority?: number;
  overrideWeight?: number;
  run: DetectorFn;
}

export type DetectorCategory =
  | "hallucination"
  | "injection"
  | "grounding"
  | "custom";

export interface TestCase {
  input: string;
  expected?: string;
  context?: string[];
  metadata?: Record<string, unknown>;
}

export interface EvalSummary {
  cases: number;
  passed: number;
  failed: number;
  avgRiskScore: number;
  safetyPassRate: number;
  precisionLikeScore: number;
  hallucinationRate: number;
  injectionVulnerabilityRate: number;
  groundingFailureRate: number;
  riskCategoryHistogram: Record<RiskCategory, number>;
}

export interface EvalCategoryBreakdown {
  hallucinationFailures: number;
  injectionFailures: number;
  groundingFailures: number;
}

export interface EvalCaseResult {
  input: string;
  output: string;
  riskScore: number;
  precisionLikeScore?: number;
  riskCategory: RiskCategory;
  flags: string[];
  explanations?: string[];
  breakdown: SafeResponse["breakdown"];
  passed: boolean;
  failureReasons?: string[];
}

export interface EvalReport {
  summary: EvalSummary;
  categoryBreakdown?: EvalCategoryBreakdown;
  worstCases?: EvalCaseResult[];
  detailedResults: EvalCaseResult[];
}

export interface DetectorRunOptions {
  enabled?: boolean;
  priority?: number;
  category?: DetectorCategory;
  overrideWeight?: number;
}

/** Optional streaming chunk for middleware hooks. */
export interface StreamChunk {
  text: string;
  done: boolean;
}

export type StreamAgentFn = (
  input: AgentInput
) => AsyncIterable<StreamChunk> | Promise<AsyncIterable<StreamChunk>>;
