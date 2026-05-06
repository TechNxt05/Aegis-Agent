/** Production-grade runtime safety + evaluation middleware for LLM agents. */

export {
  createAgentSafetyLayer,
  createAegis,
  AgentSafetyCore,
  type SafeAgent,
} from "./core/AgentSafety.js";

export type {
  SafetyConfig,
  RiskWeights,
  RiskThresholds,
  RiskConfig,
  PolicyConfig,
  HallucinationConfig,
  InjectionConfig,
  GroundingConfig,
  CitationEnforcement,
} from "./core/config.js";

export {
  DEFAULT_WEIGHTS,
  DEFAULT_THRESHOLDS,
  resolveWeights,
  resolveThresholds,
  riskToCategory,
  validateSafetyConfig,
} from "./core/config.js";

export type {
  AgentInput,
  AgentFn,
  SafeResponse,
  DetectionResult,
  DetectorFn,
  DetectorContext,
  DetectorCategory,
  RegisteredDetector,
  RiskCategory,
  TestCase,
  EvalReport,
  EvalSummary,
  EvalCaseResult,
  EvalCategoryBreakdown,
  DetectorRunOptions,
  StreamChunk,
  StreamAgentFn,
} from "./core/types.js";

export * from "./detectors/index.js";

export { aggregateRisk, type CategoryScores } from "./scoring/riskEngine.js";
export { normalizeWeights } from "./scoring/weights.js";

export {
  wrapAgent,
  wrapAgentWithHooks,
  wrapStreamingAgent,
  streamWithAccumulation,
  type WrapAgentOptions,
} from "./middleware/wrapAgent.js";

export type { RunHooks } from "./middleware/hooks.js";
export { invokeHook } from "./middleware/hooks.js";

export { runTestSuite, type TestRunnerOptions } from "./evaluation/testRunner.js";
export { evaluateCase, type EvaluateCaseOptions } from "./evaluation/evaluator.js";
export { buildEvalSummary, buildCategoryBreakdown, worstCases } from "./evaluation/metrics.js";
export { applyPolicy } from "./core/policy.js";

export { mockEmbedTexts, mockEmbedText, cosineSimilarity } from "./utils/embeddings.js";
export { normalizeText, tokenize, jaccardTokens } from "./utils/text.js";
export { createLogger, type Logger, type LogLevel } from "./utils/logger.js";
export { assertTestCasesJson } from "./utils/schema.js";
