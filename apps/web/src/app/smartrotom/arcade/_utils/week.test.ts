import { describe, expect, it } from "vitest"
import { dayState, srKey, weekTileState } from "./week"

describe("dayState", () => {
  it("marks past days claimed, the current day today until it is claimed, later days locked", () => {
    expect([1, 2, 3, 4].map((d) => dayState(d, 3, false))).toEqual([
      "claimed",
      "claimed",
      "today",
      "locked",
    ])
  })

  it("marks the current day claimed once claimed today", () => {
    expect(dayState(3, 3, true)).toBe("claimed")
    expect(dayState(4, 3, true)).toBe("locked")
  })

  it("treats a signed-out visitor (currentDay 0) as everything locked", () => {
    expect(dayState(1, 0, false)).toBe("locked")
  })
})

describe("weekTileState / srKey", () => {
  it("renames locked to pending", () => {
    expect(weekTileState(5, 3, false)).toBe("pending")
    expect(weekTileState(3, 3, false)).toBe("today")
    expect(weekTileState(2, 3, false)).toBe("claimed")
  })

  it("points at the hidden-state text keys", () => {
    expect(srKey("claimed")).toBe("week.claimed")
    expect(srKey("today")).toBe("week.today")
    expect(srKey("pending")).toBe("week.pending")
  })
})
