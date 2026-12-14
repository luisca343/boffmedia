import { describe, expect, it } from "vitest"
import { percentages, timeLeft } from "./poll"

describe("percentages", () => {
  it("reads zero everywhere with no votes", () => {
    expect(percentages([0, 0, 0])).toEqual([0, 0, 0])
    expect(percentages([])).toEqual([])
  })

  it("adds up to 100 where independent rounding would not", () => {
    for (const counts of [
      [1, 1, 1],
      [1, 1],
      [5, 3, 2],
      [7, 1, 1, 1],
      [2, 3, 4, 5],
    ]) {
      expect(percentages(counts).reduce((a, b) => a + b, 0)).toBe(100)
    }
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33])
  })

  it("keeps the exact shares exact", () => {
    expect(percentages([1, 3])).toEqual([25, 75])
    expect(percentages([4, 0])).toEqual([100, 0])
  })
})

describe("timeLeft", () => {
  const now = Date.UTC(2026, 11, 14, 12, 0, 0)
  const at = (ms: number) => new Date(now + ms).toISOString()
  const MIN = 60_000
  const HOUR = 60 * MIN

  it("is null once the poll closed", () => {
    expect(timeLeft(at(0), now)).toBeNull()
    expect(timeLeft(at(-HOUR), now)).toBeNull()
    expect(timeLeft("nonsense", now)).toBeNull()
  })

  it("uses the coarsest unit that is still at least one", () => {
    expect(timeLeft(at(20_000), now)).toEqual({ unit: "minutes", count: 1 })
    expect(timeLeft(at(45 * MIN), now)).toEqual({ unit: "minutes", count: 45 })
    expect(timeLeft(at(5 * HOUR), now)).toEqual({ unit: "hours", count: 5 })
    expect(timeLeft(at(3 * 24 * HOUR), now)).toEqual({
      unit: "days",
      count: 3,
    })
  })
})
