import { LEVEL_CONFIGS } from "../config"
import type { Cell, RowColInfo } from "../types"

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
  /** Nueva partida: the bank goes to 0 and the level to 1. */
  | { type: "newGame" }
  /** A run read back from this browser. */
  | { type: "restore"; run: VoltorbRun }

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
      return dealt(run, { banked: 0, level: MIN_LEVEL, winStreak: 0 })
    }
    case "restore": {
      return action.run
    }
  }
}

/** The level the next board is dealt at: up after a clear, down after a bomb, as the buttons promise. */
export function nextBoardLevel(run: VoltorbRun): number {
  return run.status === "cleared"
    ? nextLevelAfterWin(run.level, run.winStreak, run.flips)
    : regressLevel(run.level, run.flips)
}

// ── The board ────────────────────────────────────────────────────────────────────────────

export const GRID_SIZE = 5

/** A fresh board for `level`, with the odds of LEVEL_CONFIGS untouched. */
export function generateBoard(level: number, rng: () => number = Math.random): Cell[][] {
  const configs = LEVEL_CONFIGS[Math.min(Math.max(level, MIN_LEVEL), MAX_LEVEL) - 1]
  const config = configs[Math.floor(rng() * configs.length)]
  const board: Cell[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => ({ value: 1, revealed: false, marks: [] as number[] })),
  )
  let voltorbs = 0
  let x2s = 0
  let x3s = 0
  while (voltorbs < config.voltorbs || x2s < config.x2s || x3s < config.x3s) {
    const row = Math.floor(rng() * GRID_SIZE)
    const col = Math.floor(rng() * GRID_SIZE)
    if (board[row][col].value !== 1) continue
    if (voltorbs < config.voltorbs) {
      board[row][col].value = 0
      voltorbs++
    } else if (x2s < config.x2s) {
      board[row][col].value = 2
      x2s++
    } else if (x3s < config.x3s) {
      board[row][col].value = 3
      x3s++
    }
  }
  return board
}

/** The sum and the bombs of every row and column: the only clue the player gets. */
export function lineInfo(board: Cell[][]): { rows: RowColInfo[]; cols: RowColInfo[] } {
  const rows: RowColInfo[] = []
  const cols: RowColInfo[] = []
  for (let i = 0; i < GRID_SIZE; i++) {
    const row = { coins: 0, voltorbs: 0 }
    const col = { coins: 0, voltorbs: 0 }
    for (let j = 0; j < GRID_SIZE; j++) {
      if (board[i][j].value === 0) row.voltorbs++
      else row.coins += board[i][j].value
      if (board[j][i].value === 0) col.voltorbs++
      else col.coins += board[j][i].value
    }
    rows.push(row)
    cols.push(col)
  }
  return { rows, cols }
}

/** Every ×2 and ×3 is face up. The 1s and the bombs need not be. */
export function isBoardCleared(board: Cell[][]): boolean {
  return board.every((row) => row.every((cell) => cell.revealed || cell.value <= 1))
}

export const revealAll = (board: Cell[][]): Cell[][] =>
  board.map((row) => row.map((cell) => ({ ...cell, revealed: true })))

/** Turns a card face up on a copy of the board. */
export function revealAt(board: Cell[][], row: number, col: number): Cell[][] {
  return board.map((r, i) => r.map((c, j) => (i === row && j === col ? { ...c, revealed: true } : c)))
}

/**
 * Writes or erases a memo mark on a copy of the board. A mark is a note: it never flips the
 * card, and a card already face up takes none.
 */
export function toggleMark(board: Cell[][], row: number, col: number, mark: number): Cell[][] {
  if (board[row][col].revealed) return board
  return board.map((r, i) =>
    r.map((c, j) => {
      if (i !== row || j !== col) return c
      const marks = c.marks.includes(mark) ? c.marks.filter((m) => m !== mark) : [...c.marks, mark]
      return { ...c, marks }
    }),
  )
}
