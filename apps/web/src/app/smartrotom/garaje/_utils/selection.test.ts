import { describe, expect, it } from "vitest"
import { resolveSelection } from "./selection"

describe("resolveSelection", () => {
  it("keeps the selected ref after a reorder", () => {
    expect(resolveSelection(["b", "a", "c"], "a")).toBe("a")
  })

  it("falls back to the first vehicle when the selected ref disappears", () => {
    expect(resolveSelection(["x", "y"], "gone")).toBe("x")
  })

  it("selects the first vehicle when nothing is selected yet", () => {
    expect(resolveSelection(["x", "y"], null)).toBe("x")
  })

  it("selects nothing for an empty garage", () => {
    expect(resolveSelection([], "a")).toBeNull()
    expect(resolveSelection([], null)).toBeNull()
  })

  it("tells two vehicles of the same model apart by ref", () => {
    const refs = ["aaaaaaaaaaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbbbbbbbbbb"]
    expect(resolveSelection(refs, refs[1])).toBe(refs[1])
  })
})
