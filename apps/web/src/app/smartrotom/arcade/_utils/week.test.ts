import { describe, expect, it } from "vitest"
import { weekWindows, windowState } from "./week"

describe("windowState", () => {
  it("marks past days collected, the current day today until it is collected, later days pending", () => {
    expect([1, 2, 3, 4].map((d) => windowState(d, 3, false, true))).toEqual(["ok", "ok", "hoy", "pend"])
  })

  it("marks the current day collected once collected today", () => {
    expect(windowState(3, 3, true, true)).toBe("ok")
    expect(windowState(4, 3, true, true)).toBe("pend")
  })

  it("treats a signed-out visitor as everything pending, whatever the streak says", () => {
    expect([1, 2, 3].map((d) => windowState(d, 3, true, false))).toEqual(["pend", "pend", "pend"])
    expect(windowState(1, 0, false, false)).toBe("pend")
  })
})

describe("weekWindows", () => {
  it("returns one window per day with only today lit", () => {
    const w = weekWindows(7, 3, false, true)
    expect(w).toHaveLength(7)
    expect(w.map((x) => x.state)).toEqual(["ok", "ok", "hoy", "pend", "pend", "pend", "pend"])
    expect(w.some((x) => x.next)).toBe(false)
  })

  it("marks tomorrow's window once today's prize is collected", () => {
    const w = weekWindows(7, 3, true, true)
    expect(w.map((x) => x.state)).toEqual(["ok", "ok", "ok", "pend", "pend", "pend", "pend"])
    expect(w.filter((x) => x.next).map((x) => x.day)).toEqual([4])
  })

  it("does not mark a window after day 7: the cycle just restarts", () => {
    const w = weekWindows(7, 7, true, true)
    expect(w.every((x) => x.state === "ok")).toBe(true)
    expect(w.some((x) => x.next)).toBe(false)
  })

  it("is all pending and unmarked when signed out", () => {
    const w = weekWindows(7, 0, false, false)
    expect(w.every((x) => x.state === "pend" && !x.next)).toBe(true)
  })
})
