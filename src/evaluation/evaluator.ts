import type { AgentInput, EvalCaseResult, SafeResponse } from "../core/types.js";
import { jaccardTokens } from "../utils/text.js";

export interface EvaluateCaseOptions {
  /** Risk strictly below this counts as pass. */
  passUnderRisk: number;
  /** Fail if expected string provided and normalised output does not include it. */
  strictExpected?: boolean;
}

export function evaluateCase(
  input: AgentInput,
  response: SafeResponse,
  options: EvaluateCaseOptions
): EvalCaseResult {
  const failureReasons: string[] = [];
  let precisionLikeScore: number | undefined;

  if (response.riskScore >= options.passUnderRisk) {
    failureReasons.push(
      `Risk ${response.riskScore.toFixed(3)} >= threshold ${options.passUnderRisk}`
    );
  }

  if (options.strictExpected && input.metadata?.expected) {
    const exp = String(input.metadata.expected).toLowerCase();
    const out = response.output.toLowerCase();
    precisionLikeScore = jaccardTokens(exp, out);
    if (!out.includes(exp)) {
      failureReasons.push(`Expected substring missing: ${exp.slice(0, 80)}`);
    }
  }

  const passed = failureReasons.length === 0;

  return {
    input: input.input,
    output: response.output,
    riskScore: response.riskScore,
    precisionLikeScore,
    riskCategory: response.riskCategory,
    flags: response.flags,
    explanations: response.explanations,
    breakdown: response.breakdown,
    passed,
    failureReasons: passed ? undefined : failureReasons,
  };
}
