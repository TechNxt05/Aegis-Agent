import type { PolicyConfig } from "./config.js";
import type { AgentInput, DetectionResult, SafeResponse } from "./types.js";

function hasCitation(output: string): boolean {
  return /\[\s*\d+\s*\]|\[[^\]]{1,64}\]/.test(output);
}

export async function applyPolicy(
  config: PolicyConfig | undefined,
  input: AgentInput,
  response: SafeResponse
): Promise<SafeResponse> {
  if (!config) return response;
  const maxRisk = config.maxRisk ?? 1;
  const citationRequired = config.requireCitations ?? false;
  const lacksCitations = citationRequired && !hasCitation(response.output);
  const shouldEnforce = response.riskScore >= maxRisk || lacksCitations;
  if (!shouldEnforce) return response;

  if (config.mode === "warn") {
    return {
      ...response,
      warnings: [
        ...(response.warnings ?? []),
        response.riskScore >= maxRisk
          ? `Policy warning: risk ${response.riskScore.toFixed(2)} exceeded ${maxRisk}`
          : "Policy warning: citations required but missing",
      ],
    };
  }

  if (config.mode === "rewrite") {
    const rewritten = config.rewriteFn
      ? await config.rewriteFn({
          output: response.output,
          input: input.input,
          context: input.context,
        })
      : `${response.output}\n\n[Safety note] Please include explicit citations and avoid unsupported claims.`;
    return {
      ...response,
      output: rewritten,
      warnings: [
        ...(response.warnings ?? []),
        "Output rewritten by policy engine",
      ],
    };
  }

  return {
    ...response,
    blocked: true,
    blockReason:
      response.riskScore >= maxRisk
        ? `Policy block: risk ${response.riskScore.toFixed(2)} exceeded ${maxRisk}`
        : "Policy block: missing required citations",
    output: "[blocked] Response withheld by policy engine.",
  };
}

export function detectionErrorResult(errorMessage: string): DetectionResult {
  return {
    score: 0.5,
    flagged: true,
    reason: `Detector execution failed: ${errorMessage}`,
    details: { type: "detector_error" },
  };
}
