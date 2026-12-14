import { describe, expect, it } from "vitest"
import { fmtMoney } from "./money"

describe("fmtMoney", () => {
  it("groups thousands with a narrow no-break space and puts a no-break space before the symbol", () => {
    expect(fmtMoney(1150)).toBe("1\u202f150\u00a0₽")
    expect(fmtMoney(1234567)).toBe("1\u202f234\u202f567\u00a0₽")
  })

  it("never inserts a breaking space", () => {
    expect(fmtMoney(1150)).not.toContain(" ")
  })

  it("keeps small amounts bare, rounds, and survives non-finite input", () => {
    expect(fmtMoney(5)).toBe("5\u00a0₽")
    expect(fmtMoney(12.6)).toBe("13\u00a0₽")
    expect(fmtMoney(Number.NaN)).toBe("0\u00a0₽")
  })

  it("shows a negative with a true minus sign", () => {
    expect(fmtMoney(-1150)).toBe("\u22121\u202f150\u00a0₽")
  })
})
