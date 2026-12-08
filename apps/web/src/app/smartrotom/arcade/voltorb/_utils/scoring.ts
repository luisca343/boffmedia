/**
 * The score and level rules of Gira Voltorb as a pure reducer. The component
 * used to keep them in a dozen `useState`s that read each other's stale values;
 * here one function owns them, so the dialogs, the game-over message and the
 * banked total always agree.
 *
 * Rules that did NOT change: LEVEL_CONFIGS and its odds, 5x5 board, a flipped
 * card multiplies the round, a Voltorb ends the run.
 */

export const MIN_LEVEL = 1
/** The highest level a normal clear reaches; level 8 needs a streak. */
export const TOP_NORMAL_LEVEL = 7
export const MAX_LEVEL = 8
/** Consecutive clears (this one included) that open level 8. */
export const WIN_STREAK_FOR_MAX = 4
/** Cards flipped in the clear that opens level 8. */
export const FLIPS_FOR_MAX = 8

export type VoltorbStatus = "playing" | "lost" | "cleared"

export interface VoltorbRun {
  level: number
  /** Coins kept from earlier rounds. Only a clear or a cash-out adds to it. */
  banked: number
  /** The running multiplier of the round in play; it is lost with a Voltorb. */
  round: number
  /** Safe cards flipped on this board. */
  flips: number
  /** Consecutive cleared boards. A loss, a cash-out or a new game resets it. */
  winStreak: number
  status: VoltorbStatus
  /** What the Voltorb took: the round only, never the bank. */
  lostCoins: number
  /** Bumps whenever a new board has to be dealt. */
  deal: number
}

export type VoltorbAction =
  /** `value` is the card under the tile: 0 = Voltorb, 1, 2 or 3. */
  | { type: "flip"; value: number }
  /** Every multiplier is up: the round goes to the bank. */
  | { type: "cleared" }
  | { type: "cashOut" }
  | { type: "nextLevel" }
  | { type: "restartAfterLoss" }
  | { type: "newGame" }

export const INITIAL_RUN: VoltorbRun = {
  level: MIN_LEVEL,
  banked: 0,
  round: 0,
  flips: 0,
  winStreak: 0,
  status: "playing",
  lostCoins: 0,
  deal: 0,
}

/** Dropping a level after a cash-out or a loss: never above the flips, never below 1. */
export function regressLevel(level: number, flips: number): number {
  return Math.max(Math.min(level, flips), MIN_LEVEL)
}

/** The level after clearing a board. A win never lowers the level. */
export function nextLevelAfterWin(level: number, winStreak: number, flips: number): number {
  if (winStreak >= WIN_STREAK_FOR_MAX && flips >= FLIPS_FOR_MAX) return MAX_LEVEL
  return Math.max(level, Math.min(level + 1, TOP_NORMAL_LEVEL))
}

/** A fresh board at `level`: the round and flips restart, bank and streak are the caller's. */
function dealt(run: VoltorbRun, patch: Partial<VoltorbRun>): VoltorbRun {
  return {
    ...run,
    round: 0,
    flips: 0,
    status: "playing",
    lostCoins: 0,
    deal: run.deal + 1,
    ...patch,
  }
}

export function voltorbReducer(run: VoltorbRun, action: VoltorbAction): VoltorbRun {
  switch (action.type) {
    case "flip": {
      if (run.status !== "playing") return run
      if (action.value === 0) {
        // The Voltorb takes the round. The bank stays where it was.
        return { ...run, status: "lost", lostCoins: run.round, round: 0, winStreak: 0 }
      }
      const round = run.round === 0 ? action.value : run.round * action.value
      return { ...run, round, flips: run.flips + 1 }
    }
    case "cleared": {
      if (run.status !== "playing") return run
      return { ...run, status: "cleared", banked: run.banked + run.round, winStreak: run.winStreak + 1 }
    }
    case "cashOut": {
      if (run.status !== "playing") return run
      return dealt(run, {
        banked: run.banked + run.round,
        level: regressLevel(run.level, run.flips),
        winStreak: 0,
      })
    }
    case "nextLevel": {
      if (run.status !== "cleared") return run
      return dealt(run, { level: nextLevelAfterWin(run.level, run.winStreak, run.flips) })
    }
    case "restartAfterLoss": {
      if (run.status !== "lost") return run
      return dealt(run, { level: regressLevel(run.level, run.flips), winStreak: 0 })
    }
    case "newGame": {
      return dealt(run, {
        banked: 0,
        level: regressLevel(run.level, run.flips),
        winStreak: 0,
      })
    }
  }
}
