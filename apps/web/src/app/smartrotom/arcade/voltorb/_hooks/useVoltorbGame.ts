"use client"

import { useCallback, useEffect, useMemo, useReducer, useState } from "react"
import { useRetoStore } from "../../_hooks/useRetoStore"
import type { VoltorbCellSave, VoltorbSave } from "../../_utils/retoStore"
import type { Cell, RowColInfo } from "../types"
import {
  INITIAL_RUN,
  generateBoard,
  isBoardCleared,
  lineInfo,
  revealAll,
  revealAt,
  toggleMark,
  voltorbReducer,
  type VoltorbAction,
  type VoltorbRun,
} from "../_utils/scoring"

export type VoltorbConfirm = "cobrar" | "nueva" | null

export type FlipOutcome = { kind: "none" } | { kind: "marked" } | { kind: "safe" } | { kind: "voltorb" }

const toCells = (grid: Cell[][]): VoltorbCellSave[] =>
  grid.flat().map((cell) => ({ v: cell.value, up: cell.revealed, mk: cell.marks }))

const toGrid = (cells: VoltorbCellSave[]): Cell[][] =>
  Array.from({ length: 5 }, (_, row) =>
    cells.slice(row * 5, row * 5 + 5).map((cell) => ({ value: cell.v, revealed: cell.up, marks: cell.mk })),
  )

const toSave = (run: VoltorbRun, grid: Cell[][]): VoltorbSave => ({ v: 1, run, cells: toCells(grid) })

/**
 * Gira Voltorb's state. The run (level, bank, round, status) lives in the pure reducer of
 * `_utils/scoring`; the board and its memo marks live here, and so does the inline
 * two-step confirm of Cobrar and Nueva partida.
 *
 * Signed in, the whole run is saved in this browser after every change and read back on
 * the way in, so leaving the page keeps it (OA5): a lost or cleared board waits to be
 * dismissed, Nueva partida deals a fresh one over it. The reto («completa un tablero»)
 * resolves on the first cleared board of the day; the marca is the highest bank reached,
 * with its level. Signed out the machine plays as Práctica: nothing is read or written
 * (OD2). The store never throws and its setters are no-ops without a player.
 */
export function useVoltorbGame() {
  const store = useRetoStore()
  const { uuid, ready, voltorb: saved, saveVoltorb, setReto, setMark } = store

  const [run, dispatchRun] = useReducer(voltorbReducer, INITIAL_RUN)
  const [board, setBoard] = useState<{ deal: number; grid: Cell[][] }>({ deal: -1, grid: [] })
  const [memoMode, setMemoMode] = useState(false)
  const [selectedMark, setSelectedMark] = useState(0)
  const [confirm, setConfirm] = useState<VoltorbConfirm>(null)
  /** The multiplier just flipped («×3 · RONDA 9»), and the card a bomb was found on. Not saved. */
  const [last, setLast] = useState<number | null>(null)
  const [hit, setHit] = useState<{ row: number; col: number } | null>(null)
  /** The player whose saved run has been read back (or found missing). */
  const [restoredFor, setRestoredFor] = useState<string | null>(null)

  const hydrated = !uuid || restoredFor === uuid

  // A new board whenever the reducer says one is due. Generated in an effect so the server
  // render and the first client render agree (empty).
  useEffect(() => {
    if (board.deal !== run.deal) setBoard({ deal: run.deal, grid: generateBoard(run.level) })
  }, [board.deal, run.deal, run.level])

  // The saved run, once per player. After the effect above, so a saved board wins over the
  // one just dealt.
  useEffect(() => {
    if (!ready || !uuid || restoredFor === uuid) return
    setRestoredFor(uuid)
    if (saved) {
      dispatchRun({ type: "restore", run: saved.run })
      setBoard({ deal: saved.run.deal, grid: toGrid(saved.cells) })
    }
  }, [ready, uuid, restoredFor, saved])

  // One frame between the reducer dealing and the effect landing would show the old, fully
  // revealed board; showing nothing is the honest placeholder.
  const grid = useMemo(() => (hydrated && board.deal === run.deal ? board.grid : []), [hydrated, board, run.deal])

  // Every change is saved, signed in only, and never before the saved run has been read.
  useEffect(() => {
    if (!uuid || restoredFor !== uuid || grid.length === 0) return
    saveVoltorb(toSave(run, grid))
  }, [uuid, restoredFor, run, grid, saveVoltorb])

  const { rows, cols } = useMemo(
    () => (grid.length ? lineInfo(grid) : { rows: [] as RowColInfo[], cols: [] as RowColInfo[] }),
    [grid],
  )
  const voltorbCount = useMemo(() => cols.reduce((sum, info) => sum + info.voltorbs, 0), [cols])

  /** Writes or erases a note on a card. It never flips it. */
  const markCell = useCallback(
    (row: number, col: number, mark: number): FlipOutcome => {
      if (run.status !== "playing" || grid.length === 0 || grid[row][col].revealed) return { kind: "none" }
      setBoard({ deal: board.deal, grid: toggleMark(grid, row, col, mark) })
      setConfirm(null)
      return { kind: "marked" }
    },
    [run.status, grid, board.deal],
  )

  const flip = useCallback(
    (row: number, col: number): FlipOutcome => {
      if (run.status !== "playing" || grid.length === 0) return { kind: "none" }
      if (memoMode) return markCell(row, col, selectedMark)
      const cell = grid[row][col]
      if (cell.revealed) return { kind: "none" }
      setConfirm(null)

      const opened = revealAt(grid, row, col)
      if (cell.value === 0) {
        setBoard({ deal: board.deal, grid: revealAll(opened) })
        dispatchRun({ type: "flip", value: 0 })
        setHit({ row, col })
        return { kind: "voltorb" }
      }

      const cleared = isBoardCleared(opened)
      setBoard({ deal: board.deal, grid: cleared ? revealAll(opened) : opened })
      dispatchRun({ type: "flip", value: cell.value })
      setLast(cell.value)
      if (cleared) {
        dispatchRun({ type: "cleared" })
        // The round goes to the bank: the reto is solved and the bank may be the best yet.
        const round = run.round === 0 ? cell.value : run.round * cell.value
        setReto("voltorb", "resuelto")
        setMark({ game: "voltorb", bank: run.banked + round, level: run.level })
      }
      return { kind: "safe" }
    },
    [run, grid, board.deal, memoMode, selectedMark, markCell, setReto, setMark],
  )

  /** Cobrar and Nueva partida ask first, next to the button; flipping or Cancelar drops the question. */
  const ask = useCallback(
    (what: Exclude<VoltorbConfirm, null>) => {
      if (what === "cobrar" && (run.status !== "playing" || run.round === 0)) return
      setMemoMode(false)
      setConfirm(what)
    },
    [run.status, run.round],
  )
  const cancelConfirm = useCallback(() => setConfirm(null), [])

  const acceptConfirm = useCallback(() => {
    if (confirm === "cobrar") {
      if (run.status === "playing" && run.banked + run.round > 0) {
        setMark({ game: "voltorb", bank: run.banked + run.round, level: run.level })
      }
      dispatchRun({ type: "cashOut" })
    } else if (confirm === "nueva") {
      dispatchRun({ type: "newGame" })
    }
    setConfirm(null)
    setMemoMode(false)
    setLast(null)
    setHit(null)
  }, [confirm, run, setMark])

  /** After a bomb or a clear: the next board. */
  const next = useCallback(() => {
    dispatchRun({ type: run.status === "lost" ? "restartAfterLoss" : "nextLevel" })
    setConfirm(null)
    setMemoMode(false)
    setLast(null)
    setHit(null)
  }, [run.status])

  const dispatch = useCallback((action: VoltorbAction) => dispatchRun(action), [])

  return {
    run,
    grid,
    rowInfo: rows,
    colInfo: cols,
    voltorbCount,
    memoMode,
    selectedMark,
    confirm,
    last,
    hit,
    /** Signed out: Práctica, nothing is stored. */
    practice: !uuid,
    /** The highest bank reached in this browser, with its level. */
    mark: store.mark("voltorb") ?? null,
    /** Today's reto: «completa un tablero». */
    reto: store.reto("voltorb"),
    day: store.day,
    toggleMemoMode: () => {
      setMemoMode((on) => !on)
      setConfirm(null)
    },
    selectMark: setSelectedMark,
    flip,
    markCell,
    ask,
    cancelConfirm,
    acceptConfirm,
    next,
    dispatch,
  }
}
