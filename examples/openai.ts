import { wrapAgent } from "../src/index.js";
import type { AgentInput } from "../src/index.js";

const openAIAgent = async ({ input }: AgentInput): Promise<string> => {
  // Example placeholder. Swap with real OpenAI SDK call.
  return `OpenAI says: ${input}`;
};

const safeOpenAI = wrapAgent(openAIAgent, {
  enforceMaxRisk: 0.8,
  grounding: {
    citationCheck: {
      enabled: true,
      requireBracketCitations: true,
      minContextCoverage: 0.15,
    },
  },
});

const result = await safeOpenAI({
  input: "Summarize SOC 2 requirements",
  context: [
    "SOC 2 is a voluntary compliance framework from AICPA.",
    "Trust Services Criteria include security, availability, processing integrity, confidentiality, and privacy.",
  ],
});

console.log(result);
