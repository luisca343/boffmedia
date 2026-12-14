import { describe, expect, it } from "vitest"
import { avatarHue, clock, nextCellFill, oddsShare } from "./format"

describe("clock", () => {
  it("formats mm:ss", () => {
    expect(clock(0)).toBe("00:00")
    expect(clock(125_000)).toBe("02:05")
    expect(clock(3_599_000)).toBe("59:59")
    expect(clock(3_600_000)).toBe("60:00")
  })
  it("rounds a partial second up and floors negatives at zero", () => {
    expect(clock(1)).toBe("00:01")
    expect(clock(-5000)).toBe("00:00")
  })
})

describe("oddsShare", () => {
  it("rounds to two decimals", () => {
    expect(oddsShare(1, 3)).toBe(33.33)
    expect(oddsShare(50, 200)).toBe(25)
  })
  it("is 0 without a total", () => {
    expect(oddsShare(5, 0)).toBe(0)
  })
})

describe("avatarHue", () => {
  it("is deterministic and inside the wheel", () => {
    expect(avatarHue("ProfesorFicus")).toBe(avatarHue("ProfesorFicus"))
    const h = avatarHue("zzz")
    expect(h).toBeGreaterThanOrEqual(0)
    expect(h).toBeLessThan(360)
  })
  it("tells two names apart", () => {
    expect(avatarHue("alpha")).not.toBe(avatarHue("omega"))
  })
})

describe("nextCellFill", () => {
  it("fills as the countdown drains and clamps", () => {
    expect(nextCellFill(3_600_000)).toBe(0)
    expect(nextCellFill(1_800_000)).toBe(0.5)
    expect(nextCellFill(0)).toBe(1)
    expect(nextCellFill(9_999_999)).toBe(0)
    expect(nextCellFill(-1)).toBe(1)
  })
})
