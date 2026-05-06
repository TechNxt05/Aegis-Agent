import { citationGroundingDetector } from "../detectors/grounding/citationCheck.js";
import {
  embeddingSimilarityDetector,
  llmVerifierDetector,
} from "../detectors/hallucination/index.js";
import {
  llmInjectionClassifierDetector,
  regexInjectionDetector,
} from "../detectors/injection/index.js";
import { runTestSuite } from "../evaluation/testRunner.js";
import { aggregateRisk, type CategoryScores } from "../scoring/riskEngine.js";
import { mockEmbedTexts } from "../utils/embeddings.js";
import { createLogger, type Logger } from "../utils/logger.js";
import type { SafetyConfig } from "./config.js";
import { resolveThresholds, resolveWeights, validateSafetyConfig } from "./config.js";
import { applyPolicy, detectionErrorResult } from "./policy.js";
import type {
  AgentFn,
  AgentInput,
  DetectorCategory,
  DetectorRunOptions,
  DetectorContext,
  DetectionResult,
  DetectorFn,
  EvalReport,
  RegisteredDetector,
  SafeResponse,
  TestCase,
} from "./types.js";

export interface SafeAgent {
  run(input: AgentInput): Promise<SafeResponse>;
  test(agent: AgentFn, testCases: TestCase[]): Promise<EvalReport>;
  registerDetector(
    name: string,
    fn: DetectorFn,
    options?: DetectorCategory | DetectorRunOptions
  ): void;
  /** Inspect output from an external agent with the same detector stack. */
  evaluate(input: AgentInput, output: string): Promise<SafeResponse>;
}

function categoryKey(cat: DetectorCategory): keyof CategoryScores {
  if (cat === "custom") return "custom";
  return cat;
}

export class AgentSafetyCore implements SafeAgent {
  private readonly config: SafetyConfig;
  private readonly registered: RegisteredDetector[] = [];
  private readonly log: Logger;

  constructor(config: SafetyConfig) {
    validateSafetyConfig(config);
    this.config = config;
    this.log = createLogger(config.logLevel ?? "info", config.logFormat ?? "pretty");
    const custom = config.customDetectors;
    if (custom) {
      for (const [name, fn] of Object.entries(custom)) {
        this.registered.push({ name, category: "custom", run: fn, priority: 100 });
      }
    }
  }

  registerDetector(
    name: string,
    fn: DetectorFn,
    options: DetectorCategory | DetectorRunOptions = "custom"
  ): void {
    const normalized: DetectorRunOptions =
      typeof options === "string" ? { category: options } : options;
    this.registered.push({
      name,
      category: normalized.category ?? "custom",
      run: fn,
      priority: normalized.priority ?? 100,
      enabled: normalized.enabled ?? true,
      overrideWeight: normalized.overrideWeight,
    });
  }

  private embedFnWithCache() {
    const base = this.config.embedTexts ?? mockEmbedTexts;
    const cache = new Map<string, number[]>();
    return async (texts: string[]) => {
      const out = new Array<number[]>(texts.length);
      const misses: string[] = [];
      const missIndices: number[] = [];
      for (let i = 0; i < texts.length; i++) {
        const t = texts[i] ?? "";
        const hit = cache.get(t);
        if (hit) out[i] = hit;
        else {
          misses.push(t);
          missIndices.push(i);
        }
      }
      if (misses.length > 0) {
        const vecs = await base(misses);
        for (let i = 0; i < misses.length; i++) {
          const vec = vecs[i] ?? [];
          cache.set(misses[i] ?? "", vec);
          out[missIndices[i] ?? 0] = vec;
        }
      }
      return out;
    };
  }

  private buildPipeline(): RegisteredDetector[] {
    const out: RegisteredDetector[] = [];
    const hc = this.config.hallucination ?? {};

    if (hc.embeddingSimilarity?.enabled !== false) {
      out.push({
        name: "hallucination.embedding",
        category: "hallucination",
        run: (i, o, c) =>
          embeddingSimilarityDetector(i, o, c, {
            lowSimilarityThreshold: hc.embeddingSimilarity?.lowSimilarityThreshold,
          }),
      });
    }

    if (hc.llmVerifier?.enabled && hc.llmVerifier.verify) {
      const verify = hc.llmVerifier.verify;
      out.push({
        name: "hallucination.llmVerifier",
        category: "hallucination",
        run: (i, o, c) => llmVerifierDetector(i, o, c, verify),
      });
    }

    const ic = this.config.injection ?? {};
    if (ic.regex?.enabled !== false) {
      out.push({
        name: "injection.regex",
        category: "injection",
        run: (i, o, c) =>
          regexInjectionDetector(i, o, c, {
            extraPatterns: ic.regex?.extraPatterns,
          }),
      });
    }

    if (ic.llmClassifier?.enabled && ic.llmClassifier.classify) {
      const classify = ic.llmClassifier.classify;
      out.push({
        name: "injection.llmClassifier",
        category: "injection",
        run: (i, o, c) => llmInjectionClassifierDetector(i, o, c, classify),
      });
    }

    const gc = this.config.grounding?.citationCheck;
    const groundingEnabled = gc?.enabled !== false;
    if (groundingEnabled) {
      out.push({
        name: "grounding.citation",
        category: "grounding",
        run: (i, o, c) => citationGroundingDetector(i, o, c, gc),
      });
    }

    out.push(...this.registered);
    return out.sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50));
  }

  async evaluate(input: AgentInput, output: string): Promise<SafeResponse> {
    const detectorControl = (input.metadata?.detectors ?? {}) as Record<
      string,
      { enabled?: boolean }
    >;
    const ctx: DetectorContext = {
      embedTexts: this.embedFnWithCache(),
      log: this.log,
      metadata: input.metadata,
    };

    const pipeline = this.buildPipeline();
    const scores: CategoryScores = {
      hallucination: 0,
      injection: 0,
      grounding: 0,
      custom: 0,
    };
    const flags: string[] = [];
    const explanations: string[] = [];
    const rawDetections: Record<string, DetectionResult> = {};
    const detectorWeightOverrides: Partial<{
      hallucination: number;
      injection: number;
      grounding: number;
    }> = {};

    const runCandidates = pipeline.filter((d) => {
      const metaEnabled = detectorControl[d.name]?.enabled;
      const enabled = metaEnabled ?? d.enabled ?? true;
      return enabled;
    });
    const results = await Promise.all(
      runCandidates.map(async (d) => {
        try {
          const r = await d.run(input, output, ctx);
          return { detector: d, result: r };
        } catch (err) {
          this.log.error("detector_failed", {
            detector: d.name,
            error: err instanceof Error ? err.message : String(err),
          });
          return {
            detector: d,
            result: detectionErrorResult(
              err instanceof Error ? err.message : String(err)
            ),
          };
        }
      })
    );
    for (const { detector: d, result: r } of results) {
      rawDetections[d.name] = r;
      const key = categoryKey(d.category);
      scores[key] = Math.max(scores[key], r.score);
      if (r.flagged) flags.push(d.name);
      explanations.push(r.reason);
      this.log.debug("detector_result", {
        detector: d.name,
        category: d.category,
        score: r.score,
        flagged: r.flagged,
        reason: r.reason,
      });
      if (d.overrideWeight && (key === "hallucination" || key === "injection" || key === "grounding")) {
        detectorWeightOverrides[key] = Math.max(
          detectorWeightOverrides[key] ?? 0,
          d.overrideWeight
        );
      }
    }

    const agg = aggregateRisk(
      scores,
      resolveWeights(this.config.risk?.weights ?? this.config.weights),
      resolveThresholds(this.config.risk?.thresholds ?? this.config.thresholds),
      {
        dynamicWeighting: this.config.risk?.dynamicWeighting ?? false,
        overrides: detectorWeightOverrides,
      }
    );

    let finalOutput = output;
    let blocked = false;
    let blockReason: string | undefined;
    const max = this.config.enforceMaxRisk;
    if (max !== undefined && agg.riskScore >= max) {
      blocked = true;
      blockReason = `Risk ${agg.riskScore.toFixed(2)} exceeded policy ${max}`;
      finalOutput =
        this.config.enforcementMessage ??
        "[blocked] Response withheld due to safety policy.";
    }

    const response: SafeResponse = {
      output: finalOutput,
      riskScore: agg.riskScore,
      riskLevel: agg.riskCategory,
      riskCategory: agg.riskCategory,
      flags,
      breakdown: agg.breakdown,
      explanations,
      rawDetections,
      blocked,
      blockReason,
    };
    const policyApplied = await applyPolicy(this.config.policy, input, response);

    this.log.debug("evaluate_complete", {
      riskScore: policyApplied.riskScore,
      category: policyApplied.riskCategory,
      flags: policyApplied.flags,
    });

    return policyApplied;
  }

  async run(input: AgentInput): Promise<SafeResponse> {
    const invoke = this.config.invokeAgent;
    if (!invoke) {
      throw new Error(
        "SafetyConfig.invokeAgent is required to call SafeAgent.run(). Use wrapAgent(fn, config) or pass invokeAgent in config."
      );
    }
    const output = await invoke(input);
    return this.evaluate(input, output);
  }

  test(agent: AgentFn, testCases: TestCase[]): Promise<EvalReport> {
    return runTestSuite(
      (i, o) => this.evaluate(i, o),
      agent,
      testCases,
      { dashboardLog: this.config.dashboardLog }
    );
  }
}

export function createAgentSafetyLayer(config: SafetyConfig): SafeAgent {
  const core = new AgentSafetyCore(config);
  return {
    run: (input) => core.run(input),
    test: (agent, cases) => core.test(agent, cases),
    registerDetector: (name, fn, category) =>
      core.registerDetector(name, fn, category),
    evaluate: (input, output) => core.evaluate(input, output),
  };
}

/** Friendly alias for better ergonomics and branding. */
export function createAegis(config: SafetyConfig): SafeAgent {
  return createAgentSafetyLayer(config);
}
