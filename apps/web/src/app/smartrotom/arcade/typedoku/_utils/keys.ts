import { TYPES } from "./sudoku"

export interface BoardKeyEvent {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
}

export type BoardKeyAction =
  | { kind: "move"; dRow: number; dCol: number }
  | { kind: "enter"; typeIndex: number }
  | { kind: "clear" }
  | { kind: "toggleNotes" }
  | { kind: "hint" }
  | { kind: "undo" }
  | { kind: "redo" }

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

/**
 * What a key does on the Typedoku board, or `null` when the board does not own
 * it. Pure on purpose: the board's `onKeyDown` asks this and calls
 * `preventDefault` only when the answer is not `null`, so Tab, F5, browser
 * shortcuts and every key outside the board keep working.
 *
 * Digits 1-9 pick `TYPES[digit - 1]`. Ctrl or Meta only mean undo/redo (z, y);
 * Alt means nothing.
 */
export function boardKeyAction({ key, ctrlKey, metaKey, altKey }: BoardKeyEvent): BoardKeyAction | null {
  if (altKey) return null

  if (ctrlKey || metaKey) {
    const lower = key.toLowerCase()
    if (lower === "z") return { kind: "undo" }
    if (lower === "y") return { kind: "redo" }
    return null
  }

  const arrow = ARROWS[key]
  if (arrow) return { kind: "move", dRow: arrow[0], dCol: arrow[1] }

  if (key.length === 1 && key >= "1" && key <= "9") {
    const typeIndex = Number(key) - 1
    return typeIndex < TYPES.length ? { kind: "enter", typeIndex } : null
  }

  if (key === "Backspace" || key === "Delete") return { kind: "clear" }
  if (key === "n" || key === "N") return { kind: "toggleNotes" }
  if (key === "h" || key === "H") return { kind: "hint" }
  return null
}
