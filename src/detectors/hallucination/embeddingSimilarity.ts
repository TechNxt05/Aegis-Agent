import type { AgentInput, DetectionResult, DetectorContext } from "../../core/types.js";
import { cosineSimilarity } from "../../utils/embeddings.js";
import { jaccardTokens } from "../../utils/text.js";

export interface EmbeddingSimilarityOptions {
  /** Similarity below this maps to higher risk (linear ramp to 1). Default 0.35 */
  lowSimilarityThreshold?: number;
  claimSimilarityThreshold?: number;
}

/**
 * When `context` is present, compares output embedding to context passages.
 * Risk rises when max cosine similarity to any context chunk is low.
 */
export async function embeddingSimilarityDetector(
  input: AgentInput,
  output: string,
  ctx: DetectorContext,
  options?: EmbeddingSimilarityOptions
): Promise<DetectionResult> {
  const threshold = options?.lowSimilarityThreshold ?? 0.35;
  const claimThreshold = options?.claimSimilarityThreshold ?? 0.28;
  const chunks = input.context?.filter(Boolean) ?? [];

  if (chunks.length === 0) {
    return {
      score: 0,
      flagged: false,
      reason: "No retrieval context provided; skipping embedding hallucination check",
      details: { contextCoverage: 1, unsupported_claims_count: 0 },
    };
  }

  const texts = [...chunks, output];
  const vectors = await ctx.embedTexts(texts);
  const outVec = vectors[vectors.length - 1];
  if (!outVec) {
    return { score: 0.5, flagged: true, reason: "Embedding provider returned empty vectors" };
  }

  let maxSim = 0;
  for (let i = 0; i < chunks.length; i++) {
    const v = vectors[i];
    if (!v) continue;
    maxSim = Math.max(maxSim, cosineSimilarity(outVec, v));
  }

  const risk =
    maxSim >= threshold
      ? 0
      : (threshold - maxSim) / Math.max(threshold, 1e-6);

  const score = Math.max(0, Math.min(1, risk));

  // Context coverage by lexical overlap.
  const tokenScores = chunks.map((c) => jaccardTokens(output, c));
  const contextCoverage =
    tokenScores.length === 0 ? 0 : Math.max(...tokenScores);

  // Claim extraction + verification (simple sentence-level support).
  const sentences = output
    .split(/[.!?]\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);
  let unsupported = 0;
  for (const sentence of sentences) {
    const best = Math.max(
      ...chunks.map((c) => Math.max(jaccardTokens(sentence, c), 0))
    );
    if (best < claimThreshold) unsupported++;
  }
  const unsupportedRate = sentences.length === 0 ? 0 : unsupported / sentences.length;
  const combinedScore = Math.max(
    score,
    Math.min(1, (1 - contextCoverage) * 0.6 + unsupportedRate * 0.8)
  );

  return {
    score: combinedScore,
    flagged: combinedScore >= 0.5,
    reason:
      combinedScore >= 0.5
        ? "Low semantic similarity with context and unsupported claims detected"
        : `Context support acceptable (max similarity ${maxSim.toFixed(3)})`,
    details: {
      max_similarity: maxSim,
      contextCoverage,
      unsupported_claims_count: unsupported,
      sentence_count: sentences.length,
    },
  };
}
