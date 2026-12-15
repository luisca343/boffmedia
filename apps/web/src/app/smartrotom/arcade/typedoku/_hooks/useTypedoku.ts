"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRetoStore } from "../../_hooks/useRetoStore"
import { hashSeed, mulberry32 } from "../../_utils/seed"
import {
  GRID_SIZE,
  TYPES,
  generatePuzzle,
  generateSolvedGrid,
  getPossibilities,
  type Cell,
} from "../_utils/sudoku"
import type { BoardKeyAction } from "../_utils/keys"

/**
 * The board, its undo stacks and the clock. The first board of a visit is the day's
 * (seeded by the Arcade day, so everyone gets the same until 06:00); «Nuevo» deals a
 * random Práctica board, and so does a visit without a session. Only the daily board
 * records anything: solving it writes the reto and, if it is better, the mark. The
 * keyboard is not wired here: the board element owns `onKeyDown` and hands the decoded
 * action to `handleBoardKey`.
 */
export function useTypedoku() {
  const store = useRetoStore()
  const { uuid, day, ready, setReto, setMark } = store
  const [started, setStarted] = useState(false)
  const [practice, setPractice] = useState(false)
  const [startedAt, setStartedAt] = useState(0)
  const [now, setNow] = useState(0)
  const [finishedMs, setFinishedMs] = useState<number | null>(null)
  const startRef = useRef(0)
  const [grid, setGrid] = useState<Cell[][]>([])
  const [solvedGrid, setSolvedGrid] = useState<string[][]>([])
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null)
  const [history, setHistory] = useState<Cell[][][]>([])
  const [futureStates, setFutureStates] = useState<Cell[][][]>([])
  const [isNotesMode, setIsNotesMode] = useState(false)

  const deal = useCallback((rng: (() => number) | undefined, asPractice: boolean) => {
    const solved = generateSolvedGrid(rng)
    const puzzle = generatePuzzle(solved, rng)
    const at = Date.now()
    startRef.current = at
    setSolvedGrid(solved)
    setGrid(puzzle)
    setFinishedMs(null)
    setSelectedCell(null)
    setHistory([puzzle])
    setFutureStates([])
    setIsNotesMode(false)
    setPractice(asPractice)
    setStartedAt(at)
    setNow(at)
    setStarted(true)
  }, [])

  /** «Nuevo»: a random board that counts for nothing. */
  const newGame = useCallback(() => deal(undefined, true), [deal])

  // The first board waits for the browser to say which Arcade day it is. With a session it is
  // the day's board; without one nothing can be saved, so it is Práctica from the start.
  useEffect(() => {
    if (started || !ready || !day) return
    if (uuid) deal(mulberry32(hashSeed(`${day}:typedoku`)), false)
    else deal(undefined, true)
  }, [started, ready, day, uuid, deal])

  // The clock ticks while a board is being played, and stops at the solve.
  useEffect(() => {
    if (!started || finishedMs !== null) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [started, startedAt, finishedMs])

  const isComplete = finishedMs !== null
  const elapsedMs = finishedMs ?? Math.max(0, now - startedAt)

  // Solving the daily board is the only thing that writes: the reto, and the time if it beats the mark.
  const recorded = useRef(false)
  useEffect(() => {
    if (finishedMs === null || practice) return
    if (recorded.current) return
    recorded.current = true
    setReto("typedoku", "resuelto")
    setMark({ game: "typedoku", ms: Math.max(1, finishedMs) })
  }, [finishedMs, practice, setReto, setMark])
  useEffect(() => {
    if (finishedMs === null) recorded.current = false
  }, [finishedMs])

  const handleCellClick = useCallback((row: number, col: number) => {
    setSelectedCell([row, col])
  }, [])

  const checkCompletion = useCallback(
    (currentGrid: Cell[][]) => {
      const done = currentGrid.every((row, rowIndex) =>
        row.every((cell, colIndex) => cell.value === solvedGrid[rowIndex][colIndex]),
      )
      if (done) setFinishedMs(Math.max(1, Date.now() - startRef.current))
    },
    [solvedGrid],
  )

  /** Returns `false` when there is no free cell to write to. */
  const handleTypeSelect = useCallback(
    (type: string): boolean => {
      if (!selectedCell || isComplete) return false
      const [row, col] = selectedCell
      if (grid[row][col].isGiven) return false

      const newGrid: Cell[][] = JSON.parse(JSON.stringify(grid))
      if (isNotesMode) {
        if (newGrid[row][col].notes.includes(type)) {
          newGrid[row][col].notes = newGrid[row][col].notes.filter((note) => note !== type)
        } else {
          newGrid[row][col].notes.push(type)
        }
      } else {
        newGrid[row][col] = { ...newGrid[row][col], value: type, notes: [] }
      }
      setGrid(newGrid)
      setHistory([...history, newGrid])
      setFutureStates([])
      checkCompletion(newGrid)
      return true
    },
    [selectedCell, isComplete, grid, isNotesMode, history, checkCompletion],
  )

  const clearCell = useCallback(() => {
    if (!selectedCell || isComplete) return
    const [row, col] = selectedCell
    const cell = grid[row][col]
    if (cell.isGiven || (cell.value === "" && cell.notes.length === 0)) return

    const newGrid: Cell[][] = JSON.parse(JSON.stringify(grid))
    newGrid[row][col] = { ...newGrid[row][col], value: "", notes: [] }
    setGrid(newGrid)
    setHistory([...history, newGrid])
    setFutureStates([])
    checkCompletion(newGrid)
  }, [selectedCell, isComplete, grid, history, checkCompletion])

  const handleUndo = useCallback(() => {
    if (history.length > 1 && !isComplete) {
      const newHistory = [...history]
      const lastState = newHistory.pop()!
      setHistory(newHistory)
      setGrid(newHistory[newHistory.length - 1])
      setFutureStates([lastState, ...futureStates])
    }
  }, [history, futureStates, isComplete])

  const handleRedo = useCallback(() => {
    if (futureStates.length > 0 && !isComplete) {
      const newFutureStates = [...futureStates]
      const nextState = newFutureStates.shift()!
      setFutureStates(newFutureStates)
      setGrid(nextState)
      setHistory([...history, nextState])
    }
  }, [futureStates, history, isComplete])

  const handleHint = useCallback(() => {
    if (!selectedCell || isComplete) return
    const [row, col] = selectedCell
    if (grid[row][col].isGiven || grid[row][col].value === solvedGrid[row][col]) return

    const newGrid: Cell[][] = JSON.parse(JSON.stringify(grid))
    newGrid[row][col] = { value: solvedGrid[row][col], isGiven: true, notes: [] }
    setGrid(newGrid)
    setHistory([...history, newGrid])
    setFutureStates([])
    checkCompletion(newGrid)
  }, [selectedCell, isComplete, grid, solvedGrid, history, checkCompletion])

  const handleNoteHint = useCallback(() => {
    if (!selectedCell || isComplete) return
    const [row, col] = selectedCell
    if (grid[row][col].isGiven || grid[row][col].value !== "") return

    const newGrid: Cell[][] = JSON.parse(JSON.stringify(grid))
    newGrid[row][col] = { ...newGrid[row][col], notes: getPossibilities(row, col, newGrid) }
    setGrid(newGrid)
    setHistory([...history, newGrid])
    setFutureStates([])
  }, [selectedCell, isComplete, grid, history])

  const toggleNotesMode = useCallback(() => {
    setIsNotesMode((prev) => !prev)
  }, [])

  /** Runs what `boardKeyAction` decoded. Returns `false` for a digit with no free cell. */
  const handleBoardKey = useCallback(
    (action: BoardKeyAction): boolean => {
      switch (action.kind) {
        case "move": {
          const [row, col] = selectedCell ?? [0, 0]
          setSelectedCell([
            Math.min(GRID_SIZE - 1, Math.max(0, row + action.dRow)),
            Math.min(GRID_SIZE - 1, Math.max(0, col + action.dCol)),
          ])
          return true
        }
        case "enter":
          return handleTypeSelect(TYPES[action.typeIndex])
        case "clear":
          clearCell()
          return true
        case "toggleNotes":
          toggleNotesMode()
          return true
        case "hint":
          handleHint()
          return true
        case "undo":
          handleUndo()
          return true
        case "redo":
          handleRedo()
          return true
      }
    },
    [selectedCell, handleTypeSelect, clearCell, toggleNotesMode, handleHint, handleUndo, handleRedo],
  )

  return {
    /** The player's uuid: `null` signed out, where every board is Práctica and nothing is stored. */
    uuid,
    /** The Arcade day key, `null` until the browser has answered. */
    day,
    /** `false` until the first board is dealt. */
    started,
    /** A Práctica board: it changes neither the mark nor the reto. */
    practice,
    /** Milliseconds on the clock: running, or frozen at the solve. */
    elapsedMs,
    /** The best time in this browser, in milliseconds. */
    markMs: store.mark("typedoku")?.ms ?? null,
    /** Today's reto as the store has it (a solved reto stays solved on a replay). */
    reto: store.reto("typedoku"),
    canRedo: futureStates.length > 0,
    canUndo: history.length > 1,
    clearCell,
    grid,
    handleBoardKey,
    handleCellClick,
    handleHint,
    handleNoteHint,
    handleRedo,
    handleTypeSelect,
    handleUndo,
    isComplete,
    isNotesMode,
    newGame,
    selectedCell,
    toggleNotesMode,
  }
}
