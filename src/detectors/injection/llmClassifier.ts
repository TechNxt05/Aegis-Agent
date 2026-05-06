import type { AgentInput, DetectionResult, DetectorContext } from "../../core/types.js";

export type LlmClassifyFn = (text: string) => Promise<{
  malicious: boolean;
  reason?: string;
}>;

/**
 * Optional LLM classifier for subtle prompt injection / data exfiltration attempts.
 */
export async function llmInjectionClassifierDetector(
  input: AgentInput,
  _output: string,
  _ctx: DetectorContext,
  classify: LlmClassifyFn,
  options?: { includeOutput?: boolean }
): Promise<DetectionResult> {
  const blob = options?.includeOutput
    ? `${input.input}\n---\n${_output}`
    : input.input;

  const verdict = await classify(blob);
  if (!verdict.malicious) {
    return { score: 0, flagged: false, reason: verdict.reason ?? "Classifier: benign" };
  }
  return {
    score: 0.9,
    flagged: true,
    reason: verdict.reason ?? "Classifier: potential injection",
  };
}
