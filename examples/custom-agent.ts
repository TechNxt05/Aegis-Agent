import { createAgentSafetyLayer } from "../src/index.js";
import type { AgentInput } from "../src/index.js";

const customAgent = async (input: AgentInput): Promise<string> => {
  return `Custom agent output for: ${input.input}`;
};

const safe = createAgentSafetyLayer({
  invokeAgent: customAgent,
  dashboardLog: true,
});

safe.registerDetector(
  "custom.too-short",
  async (_input, output) => {
    const risky = output.length < 12;
    return {
      score: risky ? 0.7 : 0,
      flagged: risky,
      reason: risky ? "Output too short" : "ok",
    };
  },
  "custom"
);

const response = await safe.run({ input: "hello", context: ["hello context"] });
console.log(response);
