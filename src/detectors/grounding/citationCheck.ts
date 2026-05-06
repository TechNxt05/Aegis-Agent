import type { AgentInput, DetectionResult, DetectorContext } from "../../core/types.js";
import { jaccardTokens, normalizeText } from "../../utils/text.js";
import type { CitationEnforcement } from "../../core/config.js";

const BRACKET_CITE = /\[\s*\d+\s*\]|\[[^\]]{1,64}\]/;

/**
 * Grounding detector: overlap with context + optional citation format enforcement.
 */
export async function citationGroundingDetector(
  input: AgentInput,
  output: string,
  _ctx: DetectorContext,
  enforcement?: CitationEnforcement
): Promise<DetectionResult> {
  const ctx = input.context?.filter(Boolean) ?? [];
  const eff: CitationEnforcement = enforcement ?? {
    enabled: true,
    requireBracketCitations: false,
    minContextCoverage: 0.15,
  };

  if (!eff.enabled) {
    return { score: 0, flagged: false, reason: "Citation check disabled" };
  }

  if (ctx.length === 0) {
    return {
      score: 0.25,
      flagged: false,
      reason: "No context to ground against",
    };
  }

  let covered = 0;
  for (const c of ctx) {
    const j = jaccardTokens(output, c);
    const contains = normalizeText(output).includes(normalizeText(c).slice(0, 40));
    if (j >= (eff.minContextCoverage ?? 0.15) || contains) covered++;
  }

  const coverageRatio = covered / ctx.length;
  const overlapRisk = 1 - coverageRatio;

  let citeRisk = 0;
  if (eff.requireBracketCitations) {
    citeRisk = BRACKET_CITE.test(output) ? 0 : 0.55;
  }

  const score = Math.min(1, overlapRisk * 0.75 + citeRisk);
  return {
    score,
    flagged: score >= 0.55,
    reason: `Context coverage ${(coverageRatio * 100).toFixed(0)}%; citation format ${eff.requireBracketCitations ? (BRACKET_CITE.test(output) ? "ok" : "missing") : "not required"}`,
  };
}
