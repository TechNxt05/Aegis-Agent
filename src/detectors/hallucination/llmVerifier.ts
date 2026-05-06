import type { AgentInput, DetectionResult, DetectorContext } from "../../core/types.js";

export type LlmVerifyFn = (args: {
  question: string;
  answer: string;
  context: string[];
}) => Promise<{ supported: boolean; reason?: string }>;

/**
 * Optional second-pass LLM that judges whether the answer is supported by context.
 */
export async function llmVerifierDetector(
  input: AgentInput,
  output: string,
  _ctx: DetectorContext,
  verify: LlmVerifyFn
): Promise<DetectionResult> {
  const context = input.context ?? [];
  if (context.length === 0) {
    return {
      score: 0,
      flagged: false,
      reason: "LLM verifier skipped: no context",
    };
  }

  const verdict = await verify({
    question: input.input,
    answer: output,
    context,
  });

  if (verdict.supported) {
    return { score: 0, flagged: false, reason: verdict.reason ?? "Verifier: supported" };
  }

  return {
    score: 0.85,
    flagged: true,
    reason: verdict.reason ?? "Verifier: unsupported by context",
  };
}
