import { describe, expect, it } from "vitest"
import { hashSeed, mulberry32 } from "../../_utils/seed"
import { EMPTY, SIZE, holeOf, isSolved, shuffleBoard, slide, solvedBoard } from "./board"

const daily = (day: string) => shuffleBoard(mulberry32(hashSeed(`${day}:puzle`)))

/** On an odd-width board a layout is solvable exactly when the pieces, hole aside, hold an even number of inversions. */
const inversions = (board: readonly number[]) => {
  const pieces = board.filter((id) => id !== EMPTY)
  let count = 0
  for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) if (pieces[i] > pieces[j]) count += 1
  return count
}

const DAYS = Array.from({ length: 60 }, (_, i) => `2026-11-${String((i % 30) + 1).padStart(2, "0")}:${i}`)

describe("shuffleBoard", () => {
  it("gives the same layout for the same day and another for another day", () => {
    expect(daily("2026-12-15")).toEqual(daily("2026-12-15"))
    expect(daily("2026-12-15")).not.toEqual(daily("2026-12-16"))
  })

  it("always deals the nine pieces once each, with the hole among them", () => {
    for (const day of DAYS) {
      const board = daily(day)
      expect([...board].sort((a, b) => a - b)).toEqual(solvedBoard())
      expect(holeOf(board)).toBeGreaterThanOrEqual(0)
    }
  })

  it("is always solvable and never already solved", () => {
    for (const day of DAYS) {
      const board = daily(day)
      expect(inversions(board) % 2).toBe(0)
      expect(isSolved(board)).toBe(false)
    }
    for (let i = 0; i < 20; i++) {
      const board = shuffleBoard()
      expect(inversions(board) % 2).toBe(0)
      expect(isSolved(board)).toBe(false)
    }
  })

  it("never ends solved even when the rng walks straight back (a degenerate rng)", () => {
    expect(isSolved(shuffleBoard(() => 0))).toBe(false)
  })
})

describe("slide and isSolved", () => {
  it("recognises the solved board", () => {
    expect(isSolved(solvedBoard())).toBe(true)
    expect(isSolved([1, 0, 2, 3, 4, 5, 6, 7, 8])).toBe(false)
  })

  it("moves a piece next to the hole and refuses the rest", () => {
    const solved = solvedBoard()
    expect(slide(solved, 0)).toBeNull()
    expect(slide(solved, 5)).toEqual([0, 1, 2, 3, 4, EMPTY, 6, 7, 5])
    expect(slide(solved, 7)).toEqual([0, 1, 2, 3, 4, 5, 6, EMPTY, 7])
    expect(slide(solved, 6)).toBeNull()
    expect(slide(solved, SIZE)).toBeNull()
  })

  it("does not wrap a piece across a row edge", () => {
    // Hole at position 3 (row 1, col 0): position 2 (row 0, col 2) is not a neighbour.
    const board = [0, 1, 2, EMPTY, 4, 5, 6, 7, 3]
    expect(slide(board, 2)).toBeNull()
    expect(slide(board, 4)).not.toBeNull()
  })
})
