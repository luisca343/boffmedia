import { describe, expect, it } from "vitest"
import { LEVEL_CONFIGS } from "../config"
import {
  FLIPS_FOR_MAX,
  INITIAL_RUN,
  MAX_LEVEL,
  WIN_STREAK_FOR_MAX,
  generateBoard,
  isBoardCleared,
  lineInfo,
  nextBoardLevel,
  nextLevelAfterWin,
  regressLevel,
  revealAll,
  revealAt,
  toggleMark,
  voltorbReducer,
  type VoltorbAction,
  type VoltorbRun,
} from "./scoring"

const play = (run: VoltorbRun, ...actions: VoltorbAction[]) => actions.reduce(voltorbReducer, run)
const run = (patch: Partial<VoltorbRun>): VoltorbRun => ({ ...INITIAL_RUN, ...patch })

describe("flip", () => {
  it("the first card sets the round and the next ones multiply it", () => {
    const r = play(INITIAL_RUN, { type: "flip", value: 2 }, { type: "flip", value: 3 }, { type: "flip", value: 1 })
    expect(r.round).toBe(6)
    expect(r.flips).toBe(3)
    expect(r.banked).toBe(0)
  })

  it("a Voltorb loses the round and keeps the bank", () => {
    const r = play(run({ banked: 40, round: 12, flips: 4, winStreak: 2 }), { type: "flip", value: 0 })
    expect(r.status).toBe("lost")
    expect(r.banked).toBe(40)
    expect(r.lostCoins).toBe(12)
    expect(r.round).toBe(0)
    expect(r.winStreak).toBe(0)
  })

  it("ignores flips once the board is over", () => {
    const lost = play(run({ round: 6 }), { type: "flip", value: 0 })
    expect(voltorbReducer(lost, { type: "flip", value: 3 })).toBe(lost)
  })
})

describe("cash-out counts once (BUG3)", () => {
  it("12 flipped coins add exactly 12 to the bank", () => {
    const r = play(INITIAL_RUN, { type: "flip", value: 3 }, { type: "flip", value: 2 }, { type: "flip", value: 2 })
    expect(r.round).toBe(12)
    const out = voltorbReducer(r, { type: "cashOut" })
    expect(out.banked).toBe(12)
    expect(out.round).toBe(0)
    expect(out.status).toBe("playing")
  })

  it("a clear banks the round once and a following cash-out has nothing left to add", () => {
    const flipped = play(INITIAL_RUN, { type: "flip", value: 3 }, { type: "flip", value: 2 })
    const cleared = voltorbReducer(flipped, { type: "cleared" })
    expect(cleared.banked).toBe(6)
    expect(voltorbReducer(cleared, { type: "cashOut" })).toBe(cleared)
  })

  it("a cash-out deals a new board", () => {
    const r = voltorbReducer(run({ round: 4, flips: 3, level: 2 }), { type: "cashOut" })
    expect(r.deal).toBe(1)
    expect(r.flips).toBe(0)
  })
})

describe("game over keeps the bank (RF-W10)", () => {
  it("loss with 40 banked: lostCoins is the round and playing again keeps the 40", () => {
    const lost = play(run({ banked: 40, level: 3, flips: 3 }), { type: "flip", value: 2 }, { type: "flip", value: 0 })
    expect(lost.lostCoins).toBe(2)
    const again = voltorbReducer(lost, { type: "restartAfterLoss" })
    expect(again.banked).toBe(40)
    expect(again.lostCoins).toBe(0)
    expect(again.status).toBe("playing")
  })

  it("restartAfterLoss only works after a loss", () => {
    const r = run({ round: 3 })
    expect(voltorbReducer(r, { type: "restartAfterLoss" })).toBe(r)
  })
})

describe("level 8 is reachable and the level never goes out of 1..8 (BUG1)", () => {
  it("level 7, four clears in a row and 8 flips opens level 8", () => {
    expect(nextLevelAfterWin(7, 4, 8)).toBe(8)
    const r = voltorbReducer(run({ level: 7, status: "cleared", winStreak: 4, flips: 8, banked: 10 }), {
      type: "nextLevel",
    })
    expect(r.level).toBe(8)
  })

  it("the streak survives dealing the next board", () => {
    const r = voltorbReducer(run({ level: 3, status: "cleared", winStreak: 2, flips: 5 }), { type: "nextLevel" })
    expect(r.winStreak).toBe(2)
    expect(r.level).toBe(4)
  })

  it("without the streak or the flips the level goes up by one and stops at 7", () => {
    expect(nextLevelAfterWin(7, 3, 8)).toBe(7)
    expect(nextLevelAfterWin(7, 4, 7)).toBe(7)
    expect(nextLevelAfterWin(6, 1, 9)).toBe(7)
  })

  it("never above 8, and a win at level 8 does not lower it", () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      for (const streak of [0, 1, 4, 9]) {
        for (const flips of [0, 8, 20]) {
          const next = nextLevelAfterWin(level, streak, flips)
          expect(next).toBeLessThanOrEqual(MAX_LEVEL)
          expect(next).toBeGreaterThanOrEqual(level)
        }
      }
    }
  })

  it("a cleared board needs a streak to open level 8, a cash-out resets it", () => {
    const r = voltorbReducer(run({ level: 7, winStreak: 4, round: 6, flips: 8 }), { type: "cashOut" })
    expect(r.winStreak).toBe(0)
    expect(r.level).toBe(7)
  })
})

describe("level never below 1 (BUG2)", () => {
  it("regress is clamped", () => {
    expect(regressLevel(5, 0)).toBe(1)
    expect(regressLevel(1, 0)).toBe(1)
    expect(regressLevel(5, 3)).toBe(3)
    expect(regressLevel(2, 9)).toBe(2)
  })

  it("a new game with no flips stays on level 1 or the current one, never 0", () => {
    const r = voltorbReducer(run({ level: 4, flips: 0, banked: 30 }), { type: "newGame" })
    expect(r.level).toBe(1)
    expect(r.banked).toBe(0)
    expect(r.deal).toBe(1)
  })

  it("a cash-out with no flips lands on 1", () => {
    expect(voltorbReducer(run({ level: 6 }), { type: "cashOut" }).level).toBe(1)
  })
})

describe("the odds are untouched", () => {
  it("has 8 levels of 5 configs", () => {
    expect(LEVEL_CONFIGS).toHaveLength(8)
    for (const level of LEVEL_CONFIGS) expect(level).toHaveLength(5)
  })

  it("keeps the first and last published configs", () => {
    expect(LEVEL_CONFIGS[0][0]).toEqual({ x2s: 3, x3s: 1, voltorbs: 6, maxCoins: 24 })
    expect(LEVEL_CONFIGS[7][4]).toEqual({ x2s: 7, x3s: 3, voltorbs: 10, maxCoins: 3456 })
  })
})

// ── The canvas cases (test-games.js, Voltorb) ───────────────────────────────────────────

/** A seeded rng, so a board is the same every time the test runs. */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const count = (board: ReturnType<typeof generateBoard>, value: number) => board.flat().filter((c) => c.value === value).length

describe("a run on the canvas preset", () => {
  const preset = run({ level: 3, banked: 96, round: 9, flips: 3, winStreak: 2 })

  it("clearing the board banks the round once, then the next board is a level up", () => {
    const cleared = voltorbReducer(preset, { type: "cleared" })
    expect(cleared.status).toBe("cleared")
    expect(cleared.banked).toBe(105)
    expect(cleared.winStreak).toBe(3)
    expect(nextBoardLevel(cleared)).toBe(4)
    const next = voltorbReducer(cleared, { type: "nextLevel" })
    expect(next).toMatchObject({ level: 4, status: "playing", round: 0, flips: 0, winStreak: 3, banked: 105 })
  })

  it("a bomb keeps the bank, drops the level to the cards flipped and says which level comes next", () => {
    const lost = play(run({ level: 4, banked: 105, winStreak: 3 }), { type: "flip", value: 2 }, { type: "flip", value: 0 })
    expect(lost).toMatchObject({ status: "lost", banked: 105, round: 0, winStreak: 0, lostCoins: 2 })
    expect(nextBoardLevel(lost)).toBe(1)
    expect(voltorbReducer(lost, { type: "restartAfterLoss" })).toMatchObject({ level: 1, banked: 105, status: "playing" })
  })

  it("Cobrar keeps or lowers the level, never raises it", () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      for (const flips of [0, 1, 4, 9, 25]) {
        const out = voltorbReducer(run({ level, flips, round: 6, winStreak: 3 }), { type: "cashOut" })
        expect(out.level).toBeLessThanOrEqual(level)
        expect(out.level).toBeGreaterThanOrEqual(1)
        expect(out.banked).toBe(6)
      }
    }
  })

  it("Nueva partida resets the bank, the level and the streak", () => {
    const r = voltorbReducer(run({ level: 6, banked: 300, round: 12, flips: 9, winStreak: 3 }), { type: "newGame" })
    expect(r).toMatchObject({ level: 1, banked: 0, round: 0, flips: 0, winStreak: 0, status: "playing" })
    expect(r.deal).toBe(1)
  })

  it("restore puts a saved run back as it was", () => {
    expect(voltorbReducer(INITIAL_RUN, { type: "restore", run: preset })).toBe(preset)
  })
})

describe("level 8 follows the constants, so the rules text cannot drift (A5)", () => {
  it("opens exactly at WIN_STREAK_FOR_MAX clears and FLIPS_FOR_MAX cards", () => {
    expect(nextLevelAfterWin(5, WIN_STREAK_FOR_MAX, FLIPS_FOR_MAX)).toBe(8)
    expect(nextLevelAfterWin(5, WIN_STREAK_FOR_MAX, FLIPS_FOR_MAX - 1)).toBe(6)
    expect(nextLevelAfterWin(7, WIN_STREAK_FOR_MAX - 1, FLIPS_FOR_MAX + 1)).toBe(7)
    expect(WIN_STREAK_FOR_MAX).toBe(4)
    expect(FLIPS_FOR_MAX).toBe(8)
  })
})

describe("the board", () => {
  it("every level deals one of its published configs", () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      for (let seed = 1; seed <= 5; seed++) {
        const board = generateBoard(level, seeded(seed * 31 + level))
        const known = LEVEL_CONFIGS[level - 1].some(
          (c) => c.x2s === count(board, 2) && c.x3s === count(board, 3) && c.voltorbs === count(board, 0),
        )
        expect(known).toBe(true)
        expect(board.flat().every((c) => !c.revealed && c.marks.length === 0)).toBe(true)
      }
    }
  })

  it("the markers give each line's sum and bombs", () => {
    const board = generateBoard(4, seeded(7))
    const { rows, cols } = lineInfo(board)
    expect(rows.reduce((a, r) => a + r.coins, 0)).toBe(cols.reduce((a, c) => a + c.coins, 0))
    expect(rows.reduce((a, r) => a + r.voltorbs, 0)).toBe(count(board, 0))
    expect(rows[0].coins).toBe(board[0].reduce((a, c) => a + c.value, 0))
  })

  it("is cleared once every x2 and x3 is up, and not before", () => {
    let board = generateBoard(3, seeded(11))
    expect(isBoardCleared(board)).toBe(false)
    board.forEach((r, i) =>
      r.forEach((c, j) => {
        if (c.value >= 2) board = revealAt(board, i, j)
      }),
    )
    expect(isBoardCleared(board)).toBe(true)
    expect(board.flat().some((c) => !c.revealed)).toBe(true)
  })

  it("a lost board shows every card", () => {
    expect(revealAll(generateBoard(2, seeded(3))).flat().every((c) => c.revealed)).toBe(true)
  })
})

describe("memo marks", () => {
  it("write and erase a note without turning the card", () => {
    const board = generateBoard(1, seeded(5))
    const marked = toggleMark(board, 0, 0, 0)
    expect(marked[0][0].marks).toEqual([0])
    expect(marked[0][0].revealed).toBe(false)
    expect(marked.flat().every((c, i) => c.revealed === board.flat()[i].revealed)).toBe(true)
    expect(toggleMark(marked, 0, 0, 0)[0][0].marks).toEqual([])
    expect(toggleMark(marked, 0, 0, 3)[0][0].marks).toEqual([0, 3])
  })

  it("leave the board they came from alone and skip a card that is face up", () => {
    const board = generateBoard(1, seeded(5))
    toggleMark(board, 1, 1, 2)
    expect(board[1][1].marks).toEqual([])
    const open = revealAt(board, 2, 2)
    expect(toggleMark(open, 2, 2, 1)).toBe(open)
  })
})
