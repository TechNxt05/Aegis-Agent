import type { AgentInput, SafeResponse } from "../core/types.js";

export interface RunHooks {
  beforeRun?: (input: AgentInput) => void | Promise<void>;
  afterRun?: (input: AgentInput, response: SafeResponse) => void | Promise<void>;
}

export async function invokeHook<A extends unknown[]>(
  fn: ((...args: A) => void | Promise<void>) | undefined,
  ...args: A
): Promise<void> {
  if (!fn) return;
  await fn(...args);
}
