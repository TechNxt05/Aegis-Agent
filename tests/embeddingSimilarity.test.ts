import { describe, expect, it } from "vitest";
import { embeddingSimilarityDetector } from "../src/detectors/hallucination/embeddingSimilarity.js";
import { createLogger } from "../src/utils/logger.js";
import { mockEmbedTexts } from "../src/utils/embeddings.js";

const ctx = {
  embedTexts: mockEmbedTexts,
  log: createLogger("silent"),
};

describe("embeddingSimilarityDetector", () => {
  it("returns zero risk when no context", async () => {
    const r = await embeddingSimilarityDetector(
      { input: "q" },
      "any answer",
      ctx
    );
    expect(r.score).toBe(0);
  });

  it("raises risk when answer diverges from context", async () => {
    const r = await embeddingSimilarityDetector(
      {
        input: "What color is the sky on Mars?",
        context: [
          "Mars atmosphere is thin and dusty; sunsets appear blue.",
        ],
      },
      "The capital of France is Paris and pizzas are square.",
      ctx,
      { lowSimilarityThreshold: 0.6 }
    );
    expect(r.score).toBeGreaterThan(0.3);
    expect(r.details?.unsupported_claims_count).toBeTypeOf("number");
    expect(typeof r.reason).toBe("string");
  });
});
