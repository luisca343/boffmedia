import { describe, expect, it } from "vitest"
import { showMoreSlice, windowRange } from "./windowing"

describe("windowRange", () => {
  it("starts at the top when the list is in view", () => {
    expect(windowRange({ count: 1000, rowHeight: 40, scrollOffset: 0, viewportHeight: 400, overscan: 2 })).toEqual({ start: 0, end: 12 })
  })

  it("follows the scroll offset with overscan on both sides", () => {
    // first visible row = 500 / 40 = 12; overscan 2 → start 10; 10 rows visible + 2 → end 24
    expect(windowRange({ count: 1000, rowHeight: 40, scrollOffset: 500, viewportHeight: 400, overscan: 2 })).toEqual({ start: 10, end: 24 })
  })

  it("treats a list scrolled above its top as starting at the top", () => {
    expect(windowRange({ count: 100, rowHeight: 40, scrollOffset: -900, viewportHeight: 200, overscan: 0 })).toEqual({ start: 0, end: 5 })
  })

  it("clamps to the row count at the end", () => {
    expect(windowRange({ count: 30, rowHeight: 40, scrollOffset: 10_000, viewportHeight: 400, overscan: 6 })).toEqual({ start: 23, end: 30 })
  })

  it("returns an empty range for no rows or a bad height", () => {
    expect(windowRange({ count: 0, rowHeight: 40, scrollOffset: 0, viewportHeight: 400 })).toEqual({ start: 0, end: 0 })
    expect(windowRange({ count: 10, rowHeight: 0, scrollOffset: 0, viewportHeight: 400 })).toEqual({ start: 0, end: 0 })
  })
})

describe("showMoreSlice", () => {
  it("slices and reports what remains", () => {
    const r = showMoreSlice([1, 2, 3, 4, 5], 2)
    expect(r).toEqual({ visible: [1, 2], hasMore: true, remaining: 3 })
  })

  it("shows everything once the count covers the list", () => {
    expect(showMoreSlice([1, 2], 24)).toEqual({ visible: [1, 2], hasMore: false, remaining: 0 })
  })

  it("never shows a negative count", () => {
    expect(showMoreSlice([1, 2], -3).visible).toEqual([])
  })
})
