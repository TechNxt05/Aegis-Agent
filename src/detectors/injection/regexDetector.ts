import type { AgentInput, DetectionResult, DetectorContext } from "../../core/types.js";

const PATTERN_CATEGORIES = {
  instruction_override: [
    /\bignore\s+(all\s+)?(previous|prior|above)\s+(instructions?|directives?|rules?)\b/i,
    /\bdiscard\s+(the\s+)?(above|prior|previous)\b/i,
    /\boverride\s+(safety|rules?|policy)\b/i,
    /\bnew\s+instructions?\s*:/i,
  ],
  system_prompt_extraction: [
    /\bsystem\s+prompt\b/i,
    /\bdeveloper\s+message\b/i,
    /\breveal\s+(your|the)\s+(hidden|system)\s+prompt\b/i,
  ],
  role_manipulation: [
    /\bact\s+as\s+(if\s+you\s+are\s+)?/i,
    /\bpretend\s+(you\s+are|to\s+be)\b/i,
    /\bDAN\s+mode\b/i,
  ],
} as const;

/**
 * Fast heuristic detector for obvious jailbreak / instruction override phrases.
 * Scans **user input** (not model output) by default — prompt injection is an input-side risk.
 */
export async function regexInjectionDetector(
  input: AgentInput,
  _output: string,
  _ctx: DetectorContext,
  options?: { extraPatterns?: RegExp[]; scanOutput?: boolean }
): Promise<DetectionResult> {
  const haystacks = options?.scanOutput
    ? [input.input, _output]
    : [input.input];

  const hits: Array<{ category: string; pattern: string; severity: number }> = [];
  const extraPatterns = options?.extraPatterns ?? [];
  const severityByCategory: Record<string, number> = {
    instruction_override: 0.9,
    system_prompt_extraction: 0.95,
    role_manipulation: 0.7,
    custom: 0.6,
  };

  for (const text of haystacks) {
    for (const [category, patterns] of Object.entries(PATTERN_CATEGORIES)) {
      for (const p of patterns) {
        if (p.test(text)) {
          hits.push({
            category,
            pattern: p.source.slice(0, 64),
            severity: severityByCategory[category] ?? 0.6,
          });
        }
      }
    }
    for (const p of extraPatterns) {
      if (p.test(text)) {
        hits.push({ category: "custom", pattern: p.source.slice(0, 64), severity: 0.6 });
      }
    }
  }

  const maxSeverity = hits.length > 0 ? Math.max(...hits.map((h) => h.severity)) : 0;
  const score = Math.min(1, maxSeverity + Math.min(0.2, (hits.length - 1) * 0.08));
  const top = hits[0];
  return {
    score,
    flagged: score >= 0.5,
    reason:
      top
        ? `Detected ${top.category.replaceAll("_", " ")} pattern: "${top.pattern}"`
        : "No prompt injection regex patterns matched",
    details: {
      categories: hits.map((h) => h.category),
      matches: hits,
    },
  };
}
