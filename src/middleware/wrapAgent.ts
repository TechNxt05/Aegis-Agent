import type { SafetyConfig } from "../core/config.js";
import type { AgentFn, AgentInput, SafeResponse, StreamAgentFn, StreamChunk } from "../core/types.js";
import { AgentSafetyCore } from "../core/AgentSafety.js";
import { invokeHook, type RunHooks } from "./hooks.js";

export interface WrapAgentOptions {
  config?: Omit<SafetyConfig, "invokeAgent">;
  hooks?: RunHooks;
}

/**
 * Wraps an arbitrary async agent function with the full safety pipeline.
 */
export function wrapAgent(
  originalAgentFn: AgentFn,
  config: SafetyConfig = {}
): (input: AgentInput) => Promise<SafeResponse> {
  const core = new AgentSafetyCore({
    ...config,
    invokeAgent: originalAgentFn,
  });
  return (input) => core.run(input);
}

/**
 * Same as `wrapAgent` but invokes lifecycle hooks around each run.
 */
export function wrapAgentWithHooks(
  originalAgentFn: AgentFn,
  options: WrapAgentOptions & { hooks: RunHooks }
): (input: AgentInput) => Promise<SafeResponse> {
  const core = new AgentSafetyCore({
    ...options.config,
    invokeAgent: originalAgentFn,
  });
  const { hooks } = options;
  return async (input) => {
    await invokeHook(hooks.beforeRun, input);
    const res = await core.run(input);
    await invokeHook(hooks.afterRun, input, res);
    return res;
  };
}

/**
 * Streaming: runs detectors on the **assembled** final text after the stream completes.
 * For token-by-token gating, plug in a custom detector that consumes partials via metadata.
 */
export function wrapStreamingAgent(
  streamFn: StreamAgentFn,
  config: SafetyConfig = {}
): (input: AgentInput) => Promise<SafeResponse> {
  const core = new AgentSafetyCore({
    ...config,
    invokeAgent: async (inp) => {
      const iterable = await streamFn(inp);
      let acc = "";
      for await (const chunk of iterable) {
        acc += chunk.text;
        if (chunk.done) break;
      }
      return acc;
    },
  });
  return (input) => core.run(input);
}

export async function* streamWithAccumulation(
  streamFn: StreamAgentFn,
  input: AgentInput
): AsyncGenerator<StreamChunk> {
  const iterable = await streamFn(input);
  for await (const chunk of iterable) {
    yield chunk;
  }
}
