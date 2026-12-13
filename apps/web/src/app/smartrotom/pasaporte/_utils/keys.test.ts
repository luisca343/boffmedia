import { describe, expect, it } from "vitest"
import { keyAction, nextRotomBuffer } from "./keys"

const OPEN = { issued: true }

describe("keyAction", () => {
  it("maps arrows, Home and End to turns", () => {
    expect(keyAction("ArrowRight", OPEN)).toEqual({ type: "next" })
    expect(keyAction("ArrowLeft", OPEN)).toEqual({ type: "prev" })
    expect(keyAction("Home", OPEN)).toEqual({ type: "home" })
    expect(keyAction("End", OPEN)).toEqual({ type: "end" })
  })

  it("maps I / i to the lamp", () => {
    expect(keyAction("i", OPEN)).toEqual({ type: "lamp" })
    expect(keyAction("I", OPEN)).toEqual({ type: "lamp" })
  })

  it("maps 1-9 to chapters and ignores 0", () => {
    expect(keyAction("1", OPEN)).toEqual({ type: "chapter", n: 1 })
    expect(keyAction("9", OPEN)).toEqual({ type: "chapter", n: 9 })
    expect(keyAction("0", OPEN)).toEqual({ type: "none" })
  })

  it("Escape asks to close the stamp slip", () => {
    expect(keyAction("Escape", OPEN)).toEqual({ type: "closeSlip" })
  })

  it("is ignored while typing in a field", () => {
    expect(keyAction("ArrowRight", { ...OPEN, targetTag: "INPUT" })).toEqual({ type: "none" })
    expect(keyAction("i", { ...OPEN, targetTag: "textarea" })).toEqual({ type: "none" })
    expect(keyAction("1", { ...OPEN, targetTag: "SELECT" })).toEqual({ type: "none" })
    expect(keyAction("ArrowRight", { ...OPEN, targetTag: "DIV", editable: true })).toEqual({ type: "none" })
    expect(keyAction("ArrowRight", { ...OPEN, targetTag: "BUTTON" })).toEqual({ type: "next" })
  })

  it("is ignored with Alt, Ctrl or Meta held", () => {
    expect(keyAction("ArrowRight", { ...OPEN, alt: true })).toEqual({ type: "none" })
    expect(keyAction("ArrowLeft", { ...OPEN, ctrl: true })).toEqual({ type: "none" })
    expect(keyAction("1", { ...OPEN, meta: true })).toEqual({ type: "none" })
    expect(keyAction("i", { ...OPEN, ctrl: true })).toEqual({ type: "none" })
  })

  it("is ignored while an overlay is open, Escape included", () => {
    expect(keyAction("ArrowRight", { ...OPEN, overlayOpen: true })).toEqual({ type: "none" })
    expect(keyAction("Escape", { ...OPEN, overlayOpen: true })).toEqual({ type: "none" })
    expect(keyAction("i", { ...OPEN, overlayOpen: true })).toEqual({ type: "none" })
  })

  it("without a passport the book is locked: no turns and no chapter digits", () => {
    const locked = { issued: false }
    expect(keyAction("ArrowRight", locked)).toEqual({ type: "none" })
    expect(keyAction("ArrowLeft", locked)).toEqual({ type: "none" })
    expect(keyAction("Home", locked)).toEqual({ type: "none" })
    expect(keyAction("End", locked)).toEqual({ type: "none" })
    expect(keyAction("3", locked)).toEqual({ type: "none" })
    expect(keyAction("i", locked)).toEqual({ type: "lamp" })
  })

  it("returns to the cover when `rotom` has been typed", () => {
    expect(keyAction("m", { ...OPEN, buffer: "roto" })).toEqual({ type: "cover" })
    expect(keyAction("m", { ...OPEN, buffer: "xroto" })).toEqual({ type: "cover" })
    expect(keyAction("m", { ...OPEN, buffer: "rot" })).toEqual({ type: "none" })
  })
})

describe("nextRotomBuffer", () => {
  it("keeps the last five characters and lower-cases them", () => {
    let buf = ""
    for (const k of "ABCDEFG") buf = nextRotomBuffer(buf, k)
    expect(buf).toBe("cdefg")
  })

  it("ignores non-printable keys and resets after a match", () => {
    expect(nextRotomBuffer("ro", "Shift")).toBe("ro")
    let buf = ""
    for (const k of "rotom") buf = nextRotomBuffer(buf, k)
    expect(buf).toBe("")
  })
})
