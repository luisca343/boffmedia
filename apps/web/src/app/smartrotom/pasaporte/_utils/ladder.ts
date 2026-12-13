import type { ClassRung } from "../_types"

/**
 * Pure ladder helpers. They take the ladder as a PARAMETER and own no threshold:
 *
 *  - the CLASS ladder is `profile.classLadder` from the API (the single source of the
 *    thresholds, owner decision Q5) — `[{ key, min }]` ascending, `min` = completion %;
 *  - the SEASON ladder is `season.ladder` from the season payload — `[{ key, name, minLp }]`.
 *
 * Nothing in this file may hard-code a rung.
 */

// ── Classes ─────────────────────────────────────────────────────────────────

/** The rung a trainer at `pct` % completion stands on: the highest one whose `min` is reached. */
export function classFor<R extends { min: number }>(pct: number, ladder: readonly R[]): R | null {
  let found: R | null = null
  for (const rung of ladder) {
    if (pct >= rung.min && (!found || rung.min >= found.min)) found = rung
  }
  return found
}

/** The next rung up, or `null` on the top class (or an empty ladder). */
export function nextClass<R extends { min: number }>(pct: number, ladder: readonly R[]): R | null {
  let next: R | null = null
  for (const rung of ladder) {
    if (rung.min > pct && (!next || rung.min < next.min)) next = rung
  }
  return next
}

/** How far a trainer is toward the next class, 0-100 (100 on the top class). */
export function classProgress(pct: number, ladder: readonly ClassRung[]): number {
  const next = nextClass(pct, ladder)
  if (!next || next.min <= 0) return 100
  return Math.max(0, Math.min(100, Math.round((pct / next.min) * 100)))
}

// ── Season ──────────────────────────────────────────────────────────────────

export interface SeasonRungLike {
  key: string
  name?: string
  minLp: number
}

export interface StandingLike {
  lp: number
  tierKey: string
  /** LP of the next rung as the API computed it; 0 / null / undefined on the top rung. */
  nextAt?: number | null
}

export interface SeasonProgress<R extends SeasonRungLike = SeasonRungLike> {
  /** Index of the trainer's rung in the ladder; -1 when `tierKey` is not on it. */
  currentIndex: number
  current: R | null
  next: R | null
  /** LP still missing for the next rung; 0 at max rank. */
  missingLp: number
  /** `ceil(missingLp / 20)`: a win is worth 20 LP. 0 at max rank. */
  winsNeeded: number
  /** Progress toward the next rung, 0-100 (100 at max rank). */
  pct: number
  maxRank: boolean
}

/** LP a win is worth. The API's own scoring (`lp = max(0, 20 * wins - 12 * losses)`). */
export const LP_PER_WIN = 20

export function seasonProgress<R extends SeasonRungLike>(
  standing: StandingLike,
  ladder: readonly R[],
): SeasonProgress<R> {
  const currentIndex = ladder.findIndex((rung) => rung.key === standing.tierKey)
  const current = currentIndex >= 0 ? ladder[currentIndex] : null
  const next = currentIndex >= 0 ? (ladder[currentIndex + 1] ?? null) : null
  const target = next ? (standing.nextAt && standing.nextAt > 0 ? standing.nextAt : next.minLp) : 0

  if (!next || target <= 0) {
    return { currentIndex, current, next: null, missingLp: 0, winsNeeded: 0, pct: 100, maxRank: !!current }
  }

  const missingLp = Math.max(0, target - standing.lp)
  return {
    currentIndex,
    current,
    next,
    missingLp,
    winsNeeded: Math.ceil(missingLp / LP_PER_WIN),
    pct: Math.max(0, Math.min(100, Math.round((standing.lp / target) * 100))),
    maxRank: false,
  }
}
