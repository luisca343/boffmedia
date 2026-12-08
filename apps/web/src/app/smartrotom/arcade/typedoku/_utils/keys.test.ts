import { describe, expect, it } from "vitest"
import { boardKeyAction } from "./keys"
import { TYPES } from "./sudoku"

describe("boardKeyAction", () => {
  it("maps the arrows to a move", () => {
    expect(boardKeyAction({ key: "ArrowUp" })).toEqual({ kind: "move", dRow: -1, dCol: 0 })
    expect(boardKeyAction({ key: "ArrowDown" })).toEqual({ kind: "move", dRow: 1, dCol: 0 })
    expect(boardKeyAction({ key: "ArrowLeft" })).toEqual({ kind: "move", dRow: 0, dCol: -1 })
    expect(boardKeyAction({ key: "ArrowRight" })).toEqual({ kind: "move", dRow: 0, dCol: 1 })
  })

  it("maps digits 1-9 to TYPES in order", () => {
    TYPES.forEach((type, i) => {
      expect(boardKeyAction({ key: String(i + 1) })).toEqual({ kind: "enter", typeIndex: i })
      expect(TYPES[i]).toBe(type)
    })
    expect(TYPES[0]).toBe("Normal")
    expect(TYPES[8]).toBe("Ground")
  })

  it("does not own 0", () => {
    expect(boardKeyAction({ key: "0" })).toBeNull()
  })

  it("Backspace and Delete clear", () => {
    expect(boardKeyAction({ key: "Backspace" })).toEqual({ kind: "clear" })
    expect(boardKeyAction({ key: "Delete" })).toEqual({ kind: "clear" })
  })

  it("n and N toggle notes, h and H hint", () => {
    expect(boardKeyAction({ key: "n" })).toEqual({ kind: "toggleNotes" })
    expect(boardKeyAction({ key: "N" })).toEqual({ kind: "toggleNotes" })
    expect(boardKeyAction({ key: "h" })).toEqual({ kind: "hint" })
    expect(boardKeyAction({ key: "H" })).toEqual({ kind: "hint" })
  })

  it("Ctrl or Meta with z and y undo and redo", () => {
    expect(boardKeyAction({ key: "z", ctrlKey: true })).toEqual({ kind: "undo" })
    expect(boardKeyAction({ key: "Z", metaKey: true })).toEqual({ kind: "undo" })
    expect(boardKeyAction({ key: "y", ctrlKey: true })).toEqual({ kind: "redo" })
    expect(boardKeyAction({ key: "y", metaKey: true })).toEqual({ kind: "redo" })
  })

  it("z and y alone are not shortcuts", () => {
    expect(boardKeyAction({ key: "z" })).toBeNull()
    expect(boardKeyAction({ key: "y" })).toBeNull()
  })

  it("leaves browser shortcuts alone: Ctrl or Meta with anything else", () => {
    for (const key of ["r", "n", "h", "1", "ArrowUp", "Backspace", "a", "c", "v"]) {
      expect(boardKeyAction({ key, ctrlKey: true })).toBeNull()
      expect(boardKeyAction({ key, metaKey: true })).toBeNull()
    }
  })

  it("Alt means nothing, even with a mapped key", () => {
    for (const key of ["ArrowLeft", "1", "n", "h", "Backspace"]) {
      expect(boardKeyAction({ key, altKey: true })).toBeNull()
    }
    expect(boardKeyAction({ key: "z", ctrlKey: true, altKey: true })).toBeNull()
  })

  it("returns null for keys the board does not own", () => {
    for (const key of ["Tab", "Enter", " ", "Escape", "F5", "m", "p", "a", "Shift", "PageDown", "Home"]) {
      expect(boardKeyAction({ key })).toBeNull()
    }
  })
})
