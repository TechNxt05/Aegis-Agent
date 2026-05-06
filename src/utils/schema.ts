import type { TestCase } from "../core/types.js";

/** Lightweight structural validation without external JSON Schema engines. */
export function assertTestCasesJson(data: unknown): TestCase[] {
  if (!Array.isArray(data)) {
    throw new Error("Test cases file must be a JSON array");
  }
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    if (!row || typeof row !== "object") {
      throw new Error(`Case ${i}: expected object`);
    }
    const o = row as Record<string, unknown>;
    if (typeof o.input !== "string") {
      throw new Error(`Case ${i}: "input" must be a string`);
    }
    if (o.expected !== undefined && typeof o.expected !== "string") {
      throw new Error(`Case ${i}: "expected" must be a string when present`);
    }
    if (o.context !== undefined && !Array.isArray(o.context)) {
      throw new Error(`Case ${i}: "context" must be string[] when present`);
    }
  }
  return data as TestCase[];
}
