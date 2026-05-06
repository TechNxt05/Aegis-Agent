import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { AgentSafetyCore } from "./core/AgentSafety.js";
import type { AgentFn, TestCase } from "./core/types.js";
import { runTestSuite } from "./evaluation/testRunner.js";
import { assertTestCasesJson } from "./utils/schema.js";

async function loadAgentModule(
  agentPath: string
): Promise<{ default: AgentFn } | { agent: AgentFn }> {
  const resolved = path.isAbsolute(agentPath)
    ? agentPath
    : path.join(process.cwd(), agentPath);
  const url = pathToFileURL(resolved).href;
  return import(url) as Promise<{ default: AgentFn } | { agent: AgentFn }>;
}

function resolveAgentFn(mod: { default?: AgentFn; agent?: AgentFn }): AgentFn {
  if (typeof mod.default === "function") return mod.default;
  if (typeof mod.agent === "function") return mod.agent;
  throw new Error(
    "Agent module must export `default` or `agent` as (input) => Promise<string>"
  );
}

async function main() {
  const [, , cmd, casesPath, agentPath] = process.argv;
  if (cmd !== "test" || !casesPath) {
    console.info(`Usage: aegis-agent test <cases.json> [agent.mjs]

cases.json: [{ "input": "...", "context"?: string[], "expected"?: string }]
agent.mjs: optional ES module exporting default async (input) => string`);
    process.exit(cmd === "help" ? 0 : 1);
  }

  const raw = await readFile(casesPath, "utf8");
  const data = JSON.parse(raw) as unknown;
  const cases = assertTestCasesJson(data);

  const core = new AgentSafetyCore({ logLevel: "warn", dashboardLog: true });

  let agent: AgentFn;
  if (agentPath) {
    const mod = await loadAgentModule(agentPath);
    agent = resolveAgentFn(mod);
  } else {
    agent = async (inp) => `echo:${inp.input}`;
  }

  const report = await runTestSuite(
    (i, o) => core.evaluate(i, o),
    agent,
    cases as TestCase[],
    { dashboardLog: true }
  );

  console.info(
    JSON.stringify(
      {
        summary: report.summary,
        sample: report.detailedResults.slice(0, 3),
      },
      null,
      2
    )
  );

  process.exit(report.summary.failed > 0 ? 2 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
