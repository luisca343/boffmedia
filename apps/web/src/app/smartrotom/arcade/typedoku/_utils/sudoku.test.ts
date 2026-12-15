import { describe, expect, it } from "vitest"
import { hashSeed, mulberry32 } from "../../_utils/seed"
import { BOX_SIZE, GRID_SIZE, TYPES, formatTime, generatePuzzle, generateSolvedGrid } from "./sudoku"

const daily = (day: string) => {
  const rng = mulberry32(hashSeed(`${day}:typedoku`))
  return generatePuzzle(generateSolvedGrid(rng), rng)
}

const isValidSolution = (grid: string[][]) => {
  const sets = (cells: string[]) => new Set(cells).size === GRID_SIZE && cells.every((c) => TYPES.includes(c))
  for (let i = 0; i < GRID_SIZE; i++) {
    if (!sets(grid[i])) return false
    if (!sets(grid.map((row) => row[i]))) return false
  }
  for (let br = 0; br < GRID_SIZE; br += BOX_SIZE) {
    for (let bc = 0; bc < GRID_SIZE; bc += BOX_SIZE) {
      const box: string[] = []
      for (let r = 0; r < BOX_SIZE; r++) for (let c = 0; c < BOX_SIZE; c++) box.push(grid[br + r][bc + c])
      if (!sets(box)) return false
    }
  }
  return true
}

describe("seeded Typedoku generators", () => {
  it("gives the same puzzle for the same day", () => {
    expect(daily("2026-12-15")).toEqual(daily("2026-12-15"))
  })

  it("gives another puzzle on another day", () => {
    expect(daily("2026-12-15")).not.toEqual(daily("2026-12-16"))
  })

  it("solves with every row, column and box holding the nine types once", () => {
    for (const day of ["2026-12-13", "2026-12-14", "2026-12-15"]) {
      expect(isValidSolution(generateSolvedGrid(mulberry32(hashSeed(`${day}:typedoku`))))).toBe(true)
    }
    expect(isValidSolution(generateSolvedGrid())).toBe(true)
  })

  it("keeps the givens on the solution and empties 45 cells", () => {
    const rng = mulberry32(hashSeed("2026-12-15:typedoku"))
    const solved = generateSolvedGrid(rng)
    const puzzle = generatePuzzle(solved, rng)
    let empty = 0
    puzzle.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell.isGiven) expect(cell.value).toBe(solved[r][c])
        else {
          empty += 1
          expect(cell.value).toBe("")
        }
      }),
    )
    expect(empty).toBe(45)
  })

  it("still deals a random board without an rng", () => {
    expect(generatePuzzle(generateSolvedGrid())).toHaveLength(GRID_SIZE)
  })
})

describe("formatTime", () => {
  it("reads minutes and seconds", () => {
    expect(formatTime(0)).toBe("00:00")
    expect(formatTime(252_000)).toBe("04:12")
    expect(formatTime(3_599_999)).toBe("59:59")
  })
})
