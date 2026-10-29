/**
 * Deterministic random numbers (design doc 12.1): the generator state is a
 * single uint32 stored in GameState, so the same state + actions always give
 * the same result.
 *
 * Algorithm: Mulberry32. To port it, implement with 32-bit unsigned integer
 * arithmetic exactly as below; rng.test.ts holds reference values.
 *   state' = (state + 0x6D2B79F5) mod 2^32
 *   t = state'
 *   t = imul(t xor (t >>> 15), t or 1)
 *   t = t xor (t + imul(t xor (t >>> 7), t or 61))
 *   value = ((t xor (t >>> 14)) as uint32) / 2^32   -> [0, 1)
 */
export function nextRandom(state: number): { value: number; state: number } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: next };
}
