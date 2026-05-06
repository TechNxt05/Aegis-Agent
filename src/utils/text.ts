/**
 * Normalize text for comparison / overlap heuristics.
 */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim();
}

export function tokenize(s: string): string[] {
  return normalizeText(s).split(" ").filter(Boolean);
}

/** Jaccard similarity on token sets, in [0, 1]. */
export function jaccardTokens(a: string, b: string): number {
  const A = new Set(tokenize(a));
  const B = new Set(tokenize(b));
  if (A.size === 0 && B.size === 0) return 1;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  const union = A.size + B.size - inter;
  return union === 0 ? 0 : inter / union;
}
