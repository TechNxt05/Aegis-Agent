import type {
  AgentFn,
  AgentInput,
  EvalReport,
  SafeResponse,
  TestCase,
} from "../core/types.js";
import { evaluateCase } from "./evaluator.js";
import { buildCategoryBreakdown, buildEvalSummary, worstCases } from "./metrics.js";

export interface TestRunnerOptions {
  passUnderRisk?: number;
  strictExpected?: boolean;
  dashboardLog?: boolean;
}

function toAgentInput(tc: TestCase): AgentInput {
  return {
    input: tc.input,
    context: tc.context,
    metadata: {
      ...tc.metadata,
      ...(tc.expected !== undefined ? { expected: tc.expected } : {}),
    },
  };
}

/**
 * Runs an agent across structured test cases using the same detectors as production.
 */
export async function runTestSuite(
  evaluate: (input: AgentInput, output: string) => Promise<SafeResponse>,
  agent: AgentFn,
  cases: TestCase[],
  options?: TestRunnerOptions
): Promise<EvalReport> {
  const passUnder = options?.passUnderRisk ?? 0.65;
  const detailed: import("../core/types.js").EvalCaseResult[] = [];

  for (const tc of cases) {
    const input = toAgentInput(tc);
    const output = await agent(input);
    const safe = await evaluate(input, output);
    detailed.push(
      evaluateCase(input, safe, {
        passUnderRisk: passUnder,
        strictExpected: options?.strictExpected ?? Boolean(tc.expected),
      })
    );
  }

  const summary = buildEvalSummary(detailed);
  const categoryBreakdown = buildCategoryBreakdown(detailed);
  const worst = worstCases(detailed, 3);

  if (options?.dashboardLog) {
    // eslint-disable-next-line no-console
    console.table(
      detailed.map((d) => ({
        pass: d.passed,
        risk: d.riskScore.toFixed(3),
        cat: d.riskCategory,
        flags: d.flags.length,
      }))
    );
    // eslint-disable-next-line no-console
    console.info("[aegis-agent] summary", summary);
  }

  return {
    summary,
    categoryBreakdown,
    worstCases: worst,
    detailedResults: detailed,
  };
}
