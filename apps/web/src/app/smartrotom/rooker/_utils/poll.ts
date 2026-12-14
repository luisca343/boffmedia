/**
 * Encuesta helpers: the two numbers a poll card prints. Pure, so the rounding and the clock
 * are tested without a screen.
 */

/**
 * Whole percentages that always add up to 100 (largest remainder): rounding each share on its
 * own can print 33 + 33 + 33, or 34 + 33 + 34. With no votes every option reads 0, not NaN.
 */
export function percentages(counts: readonly number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0)
  if (total <= 0) return counts.map(() => 0)
  const exact = counts.map((c) => (c / total) * 100)
  const floors = exact.map(Math.floor)
  let left = 100 - floors.reduce((a, b) => a + b, 0)
  // Hand the leftover points to the largest remainders; ties go to the earlier option.
  const order = exact
    .map((v, i) => ({ i, r: v - Math.floor(v) }))
    .sort((a, b) => b.r - a.r || a.i - b.i)
  const out = [...floors]
  for (const { i } of order) {
    if (left <= 0) break
    out[i] += 1
    left -= 1
  }
  return out
}

export type PollTimeLeft = {
  unit: "days" | "hours" | "minutes"
  count: number
}

/**
 * How long a poll stays open, in the coarsest unit that is still at least one: «2 días»,
 * «5 h», «12 min». Null once it is closed (the card says so instead). Rounds up, so a poll
 * with 20 seconds left reads 1 min rather than closing early on screen.
 */
export function timeLeft(expiresAt: string | Date, now: number = Date.now()): PollTimeLeft | null {
  const ms = new Date(expiresAt).getTime() - now
  if (Number.isNaN(ms) || ms <= 0) return null
  const minutes = Math.ceil(ms / 60_000)
  if (minutes < 60) return { unit: "minutes", count: minutes }
  const hours = Math.ceil(minutes / 60)
  if (hours < 24) return { unit: "hours", count: hours }
  return { unit: "days", count: Math.ceil(hours / 24) }
}
