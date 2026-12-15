import { describe, expect, it } from "vitest"
import { goodPrice, protection } from "./pricing"

describe("protection", () => {
  it("is Math.round(subtotal * rate)", () => {
    expect(protection(10_000, 0.025)).toBe(250)
    expect(protection(1_999, 0.025)).toBe(Math.round(1_999 * 0.025))
    expect(protection(0, 0.025)).toBe(0)
  })
})

describe("goodPrice", () => {
  it("flags a price at or under the band", () => {
    expect(goodPrice(9_500, 10_000, 5)).toEqual({ good: true, pct: -5 })
    expect(goodPrice(9_000, 10_000, 5)).toEqual({ good: true, pct: -10 })
  })

  it("does not flag a price inside the band or above the reference", () => {
    expect(goodPrice(9_600, 10_000, 5)).toEqual({ good: false, pct: -4 })
    expect(goodPrice(10_000, 10_000, 5)).toEqual({ good: false, pct: 0 })
    expect(goodPrice(12_000, 10_000, 5)).toEqual({ good: false, pct: 20 })
  })

  it("is null without a reference", () => {
    expect(goodPrice(500, undefined, 5)).toBeNull()
    expect(goodPrice(500, null, 5)).toBeNull()
    expect(goodPrice(500, 0, 5)).toBeNull()
  })
})
