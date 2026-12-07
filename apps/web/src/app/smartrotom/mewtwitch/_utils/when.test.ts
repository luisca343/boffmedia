import { describe, expect, it } from "vitest"
import { formatDays } from "./when"

describe("formatDays", () => {
  it("names weekdays from 0 = Sunday and joins them in the locale", () => {
    expect(formatDays([2, 4], "es-ES", "long")).toBe("martes y jueves")
    expect(formatDays([0, 6], "en-US", "long")).toBe("Sunday and Saturday")
  })
  it("has a short form for the tile", () => {
    expect(formatDays([2, 4], "es-ES", "short")).toMatch(/^mar\.? y jue\.?$/)
  })
})
