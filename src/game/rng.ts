/** mulberry32. State is a plain number so it serializes with the run. */
export interface RngHolder { rng: number }

export function nextRandom(h: RngHolder): number {
  h.rng = (h.rng + 0x6d2b79f5) >>> 0;
  let t = h.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const randInt = (h: RngHolder, n: number): number => Math.floor(nextRandom(h) * n);
export const pick = <T>(h: RngHolder, arr: readonly T[]): T => arr[randInt(h, arr.length)];

export function shuffle<T>(h: RngHolder, arr: readonly T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(h, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
