import { wrapAgent } from "../src/index.js";
import type { AgentInput } from "../src/index.js";

// Minimal LangChain-like wrapper (framework-agnostic shape)
const langChainLikeAgent = async ({ input, context }: AgentInput): Promise<string> => {
  const joined = (context ?? []).join("\n");
  return `Answer using context: ${joined}\nQuestion: ${input}`;
};

const safeChainAgent = wrapAgent(langChainLikeAgent, {
  grounding: {
    citationCheck: { enabled: true, requireBracketCitations: false },
  },
});

const res = await safeChainAgent({
  input: "What is least privilege?",
  context: ["Least privilege means granting only the minimum permissions needed."],
});

console.log(res);
