/**
 * Seeded randomness for the daily retos: the same Arcade day gives the same pick on every
 * device. Nothing here reads the clock or `Math.random`.
 */

/** FNV-1a, 32 bit. */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** mulberry32: a small seeded generator, `() => number` in [0, 1) like `Math.random`. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The day's pick: an index in [0, n) that depends only on the day key and the salt. */
export function pickDaily(dayKey: string, salt: string, n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0
  return hashSeed(`${dayKey}:${salt}`) % Math.floor(n)
}
