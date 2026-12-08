"use client"

import { useCallback, useEffect, useState } from "react"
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
 * The board and its undo stacks. The keyboard is not wired here: the board
 * element owns `onKeyDown` and hands the decoded action to `handleBoardKey`.
 */
export function useTypedoku() {
  const [grid, setGrid] = useState<Cell[][]>([])
  const [solvedGrid, setSolvedGrid] = useState<string[][]>([])
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null)
  const [isComplete, setIsComplete] = useState(false)
  const [history, setHistory] = useState<Cell[][][]>([])
  const [futureStates, setFutureStates] = useState<Cell[][][]>([])
  const [isNotesMode, setIsNotesMode] = useState(false)

  const newGame = useCallback(() => {
    const solved = generateSolvedGrid()
    const puzzle = generatePuzzle(solved)
    setSolvedGrid(solved)
    setGrid(puzzle)
    setIsComplete(false)
    setSelectedCell(null)
    setHistory([puzzle])
    setFutureStates([])
    setIsNotesMode(false)
  }, [])

  useEffect(() => {
    newGame()
  }, [newGame])

  const handleCellClick = useCallback((row: number, col: number) => {
    setSelectedCell([row, col])
  }, [])

  const checkCompletion = useCallback(
    (currentGrid: Cell[][]) => {
      setIsComplete(
        currentGrid.every((row, rowIndex) =>
          row.every((cell, colIndex) => cell.value === solvedGrid[rowIndex][colIndex]),
        ),
      )
    },
    [solvedGrid],
  )

  /** Returns `false` when there is no free cell to write to. */
  const handleTypeSelect = useCallback(
    (type: string): boolean => {
      if (!selectedCell) return false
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
    [selectedCell, grid, isNotesMode, history, checkCompletion],
  )

  const clearCell = useCallback(() => {
    if (!selectedCell) return
    const [row, col] = selectedCell
    const cell = grid[row][col]
    if (cell.isGiven || (cell.value === "" && cell.notes.length === 0)) return

    const newGrid: Cell[][] = JSON.parse(JSON.stringify(grid))
    newGrid[row][col] = { ...newGrid[row][col], value: "", notes: [] }
    setGrid(newGrid)
    setHistory([...history, newGrid])
    setFutureStates([])
    checkCompletion(newGrid)
  }, [selectedCell, grid, history, checkCompletion])

  const handleUndo = useCallback(() => {
    if (history.length > 1) {
      const newHistory = [...history]
      const lastState = newHistory.pop()!
      setHistory(newHistory)
      setGrid(newHistory[newHistory.length - 1])
      setFutureStates([lastState, ...futureStates])
    }
  }, [history, futureStates])

  const handleRedo = useCallback(() => {
    if (futureStates.length > 0) {
      const newFutureStates = [...futureStates]
      const nextState = newFutureStates.shift()!
      setFutureStates(newFutureStates)
      setGrid(nextState)
      setHistory([...history, nextState])
    }
  }, [futureStates, history])

  const handleHint = useCallback(() => {
    if (!selectedCell) return
    const [row, col] = selectedCell
    if (grid[row][col].isGiven || grid[row][col].value === solvedGrid[row][col]) return

    const newGrid: Cell[][] = JSON.parse(JSON.stringify(grid))
    newGrid[row][col] = { value: solvedGrid[row][col], isGiven: true, notes: [] }
    setGrid(newGrid)
    setHistory([...history, newGrid])
    setFutureStates([])
    checkCompletion(newGrid)
  }, [selectedCell, grid, solvedGrid, history, checkCompletion])

  const handleNoteHint = useCallback(() => {
    if (!selectedCell) return
    const [row, col] = selectedCell
    if (grid[row][col].isGiven || grid[row][col].value !== "") return

    const newGrid: Cell[][] = JSON.parse(JSON.stringify(grid))
    newGrid[row][col] = { ...newGrid[row][col], notes: getPossibilities(row, col, newGrid) }
    setGrid(newGrid)
    setHistory([...history, newGrid])
    setFutureStates([])
  }, [selectedCell, grid, history])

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
