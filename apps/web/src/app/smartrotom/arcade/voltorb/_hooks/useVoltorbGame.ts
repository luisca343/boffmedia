"use client"

import { useCallback, useEffect, useMemo, useReducer, useState } from "react"
import { LEVEL_CONFIGS } from "../config"
import type { Cell, RowColInfo } from "../types"
import { INITIAL_RUN, voltorbReducer, type VoltorbAction } from "../_utils/scoring"

const GRID_SIZE = 5

/** A fresh board for `level`, with the odds of LEVEL_CONFIGS untouched. */
function generateBoard(level: number): Cell[][] {
  const configs = LEVEL_CONFIGS[Math.max(level - 1, 0)]
  const config = configs[Math.floor(Math.random() * configs.length)]
  const board: Cell[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => ({ value: 1, revealed: false, marks: [] as number[] })),
  )

  let voltorbs = 0
  let x2s = 0
  let x3s = 0
  while (voltorbs < config.voltorbs || x2s < config.x2s || x3s < config.x3s) {
    const row = Math.floor(Math.random() * GRID_SIZE)
    const col = Math.floor(Math.random() * GRID_SIZE)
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

function lineInfo(board: Cell[][]): { rows: RowColInfo[]; cols: RowColInfo[] } {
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

const revealAll = (board: Cell[][]): Cell[][] =>
  board.map((row) => row.map((cell) => ({ ...cell, revealed: true })))

export type FlipOutcome =
  | { kind: "none" }
  | { kind: "marked" }
  | { kind: "safe"; value: number; increase: number; round: number; flips: number; cleared: boolean }
  | { kind: "voltorb"; lostCoins: number }

/**
 * Gira Voltorb's state: the run (level, bank, round, status) lives in the pure
 * reducer of `_utils/scoring`, the board and the memo marks live here. Marks are
 * written to a copy of the board — never into the cell that is on screen.
 */
export function useVoltorbGame() {
  const [run, dispatchRun] = useReducer(voltorbReducer, INITIAL_RUN)
  const [board, setBoard] = useState<{ deal: number; grid: Cell[][] }>({ deal: -1, grid: [] })
  const [memoMode, setMemoMode] = useState(false)
  const [selectedMark, setSelectedMark] = useState(0)

  // A new board whenever the reducer says a new one is due. Generated in an
  // effect so the server render and the first client render agree (empty).
  useEffect(() => {
    setBoard({ deal: run.deal, grid: generateBoard(run.level) })
  }, [run.deal, run.level])

  // One frame between the reducer dealing and the effect landing would show the
  // old, fully revealed board; showing nothing is the honest placeholder.
  const grid = useMemo(() => (board.deal === run.deal ? board.grid : []), [board, run.deal])
  const { rows, cols } = useMemo(
    () => (grid.length ? lineInfo(grid) : { rows: [], cols: [] }),
    [grid],
  )
  const voltorbCount = useMemo(() => cols.reduce((sum, info) => sum + info.voltorbs, 0), [cols])

  const flip = useCallback(
    (row: number, col: number): FlipOutcome => {
      if (run.status !== "playing" || grid.length === 0) return { kind: "none" }
      const cell = grid[row][col]

      if (memoMode) {
        const marks = cell.marks.includes(selectedMark)
          ? cell.marks.filter((mark) => mark !== selectedMark)
          : [...cell.marks, selectedMark]
        setBoard({
          deal: board.deal,
          grid: grid.map((r, i) => r.map((c, j) => (i === row && j === col ? { ...c, marks } : c))),
        })
        return { kind: "marked" }
      }
      if (cell.revealed) return { kind: "none" }

      const opened = grid.map((r, i) => r.map((c, j) => (i === row && j === col ? { ...c, revealed: true } : c)))

      if (cell.value === 0) {
        setBoard({ deal: board.deal, grid: revealAll(opened) })
        dispatchRun({ type: "flip", value: 0 })
        return { kind: "voltorb", lostCoins: run.round }
      }

      const round = run.round === 0 ? cell.value : run.round * cell.value
      const cleared = opened.every((r) => r.every((c) => c.revealed || c.value === 0 || c.value === 1))
      setBoard({ deal: board.deal, grid: cleared ? revealAll(opened) : opened })
      dispatchRun({ type: "flip", value: cell.value })
      if (cleared) dispatchRun({ type: "cleared" })
      return {
        kind: "safe",
        value: cell.value,
        increase: round - run.round,
        round,
        flips: run.flips + 1,
        cleared,
      }
    },
    [run, grid, board.deal, memoMode, selectedMark],
  )

  const dispatch = useCallback((action: VoltorbAction) => dispatchRun(action), [])

  return {
    run,
    grid,
    rowInfo: rows,
    colInfo: cols,
    voltorbCount,
    memoMode,
    selectedMark,
    toggleMemoMode: () => setMemoMode((on) => !on),
    selectMark: setSelectedMark,
    flip,
    dispatch,
  }
}
