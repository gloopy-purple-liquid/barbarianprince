import type { Rng } from './flow.ts';

/** mulberry32: small, fast, and the same everywhere. */
export function seededRng(seed: number): Rng & { next(): number } {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, die: () => Math.floor(next() * 6) + 1 };
}
