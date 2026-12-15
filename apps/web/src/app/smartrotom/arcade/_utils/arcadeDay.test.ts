import { describe, expect, it } from "vitest"
import { ARCADE_RESET_HOUR, ARCADE_TIME_ZONE, arcadeDayOf, dayKeyToDate } from "./arcadeDay"

const at = (iso: string) => new Date(iso)

describe("arcadeDayOf", () => {
  it("exposes the zone and the reset hour of the server", () => {
    expect(ARCADE_TIME_ZONE).toBe("Europe/Madrid")
    expect(ARCADE_RESET_HOUR).toBe(6)
  })

  it("keeps the previous day at 05:59 Madrid and rolls over at 06:00 (winter)", () => {
    expect(arcadeDayOf(at("2026-01-15T04:59:00Z"))).toBe("2026-01-14")
    expect(arcadeDayOf(at("2026-01-15T05:00:00Z"))).toBe("2026-01-15")
  })

  it("keeps the previous day at 05:59 Madrid and rolls over at 06:00 (summer)", () => {
    expect(arcadeDayOf(at("2026-07-15T03:59:00Z"))).toBe("2026-07-14")
    expect(arcadeDayOf(at("2026-07-15T04:00:00Z"))).toBe("2026-07-15")
  })

  it("crosses a month boundary", () => {
    expect(arcadeDayOf(at("2026-03-01T04:00:00Z"))).toBe("2026-02-28")
  })

  it("handles the fall-back day 2026-10-25 and the day before", () => {
    expect(arcadeDayOf(at("2026-10-24T03:59:00Z"))).toBe("2026-10-23")
    expect(arcadeDayOf(at("2026-10-24T04:00:00Z"))).toBe("2026-10-24")
    expect(arcadeDayOf(at("2026-10-25T04:59:00Z"))).toBe("2026-10-24")
    expect(arcadeDayOf(at("2026-10-25T05:00:00Z"))).toBe("2026-10-25")
  })

  it("handles the spring-forward day 2027-03-28 and the day before", () => {
    expect(arcadeDayOf(at("2027-03-27T04:59:00Z"))).toBe("2027-03-26")
    expect(arcadeDayOf(at("2027-03-27T05:00:00Z"))).toBe("2027-03-27")
    expect(arcadeDayOf(at("2027-03-28T03:59:00Z"))).toBe("2027-03-27")
    expect(arcadeDayOf(at("2027-03-28T04:00:00Z"))).toBe("2027-03-28")
  })
})

describe("dayKeyToDate", () => {
  it("reads a day key as that calendar date, whatever the zone", () => {
    const d = dayKeyToDate("2026-12-10")
    expect(d.getUTCFullYear()).toBe(2026)
    expect(d.getUTCMonth()).toBe(11)
    expect(d.getUTCDate()).toBe(10)
  })
})
