/**
 * Deterministic pseudo-embeddings for tests and offline use.
 * Not semantically meaningful — replace with `embedTexts` from your provider in production.
 */
const DIM = 64;

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function unitVectorFromSeed(seed: number): number[] {
  const v = new Array<number>(DIM);
  let mag = 0;
  for (let i = 0; i < DIM; i++) {
    const x = Math.sin(seed + i * 9973) * 10000;
    const w = x - Math.floor(x);
    const c = w - 0.5;
    v[i] = c;
    mag += c * c;
  }
  mag = Math.sqrt(mag) || 1;
  return v.map((c) => c / mag);
}

export function mockEmbedText(text: string): number[] {
  return unitVectorFromSeed(hashString(text));
}

export async function mockEmbedTexts(texts: string[]): Promise<number[][]> {
  return texts.map(mockEmbedText);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    const ai = a[i] ?? 0;
    const bi = b[i] ?? 0;
    dot += ai * bi;
    na += ai * ai;
    nb += bi * bi;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : Math.max(-1, Math.min(1, dot / denom));
}
