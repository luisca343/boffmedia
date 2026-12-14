import { describe, expect, it } from "vitest"
import type { TaxiTripView } from "@boffmedia/shared"
import { absoluteDate, miniProjection, missingStops, recentStopIds, relativeDate, stats, visitedIds } from "./history"

const trip = (id: number, stopId: string, charged: number, distance: number, createdAt: string): TaxiTripView => ({
  id,
  stopId,
  charged,
  distance,
  transactionId: id,
  createdAt,
})

// Newest first, as the endpoint returns them.
const TRIPS = [
  trip(5, "spawn", 140, 80, "2026-12-08T12:00:00.000Z"),
  trip(4, "puerto", 400, 600, "2026-12-05T12:00:00.000Z"),
  trip(3, "spawn", 220, 240, "2026-11-20T12:00:00.000Z"),
  trip(2, "cumbre", 900, 1600, "2026-10-02T12:00:00.000Z"),
]
const STOPS = [{ id: "spawn" }, { id: "puerto" }, { id: "cumbre" }, { id: "mercado" }, { id: "kinoko" }]

describe("stats", () => {
  it("sums trips, blocks and what was charged", () => {
    const s = stats(TRIPS, STOPS)
    expect(s.count).toBe(4)
    expect(s.distance).toBe(80 + 600 + 240 + 1600)
    expect(s.spent).toBe(140 + 400 + 220 + 900)
  })

  it("counts distinct stops visited out of the world's stops", () => {
    const s = stats(TRIPS, STOPS)
    expect(s.visited).toBe(3)
    expect(s.total).toBe(5)
  })

  it("never counts a stop that no longer exists", () => {
    const s = stats([...TRIPS, trip(1, "borrada", 100, 0, "2026-09-01T12:00:00.000Z")], STOPS)
    expect(s.visited).toBe(3)
  })

  it("reports the oldest trip as «since», wherever it sits in the list", () => {
    expect(stats(TRIPS, STOPS).since).toBe(new Date("2026-10-02T12:00:00.000Z").getTime())
  })

  it("is all zeros and no date with no trips", () => {
    expect(stats([], STOPS)).toEqual({ count: 0, distance: 0, spent: 0, visited: 0, total: 5, since: null })
  })
})

describe("visited and missing", () => {
  it("visitedIds is the distinct stop ids", () => {
    expect([...visitedIds(TRIPS)].sort()).toEqual(["cumbre", "puerto", "spawn"])
  })

  it("missingStops keeps the world's order", () => {
    expect(missingStops(TRIPS, STOPS).map((s) => s.id)).toEqual(["mercado", "kinoko"])
    expect(missingStops([], STOPS)).toHaveLength(5)
    expect(missingStops(TRIPS, [{ id: "spawn" }])).toEqual([])
  })
})

describe("relativeDate", () => {
  const now = new Date(2026, 11, 8, 20, 15).getTime()
  const ago = (ms: number) => now - ms
  const H = 3_600_000

  it("reads «ahora mismo» inside the last half hour", () => {
    expect(relativeDate(ago(2 * 60_000), now)).toEqual({ key: "dates.now" })
    expect(relativeDate(now + 5_000, now)).toEqual({ key: "dates.now" })
  })

  it("counts hours inside the last day, never zero", () => {
    expect(relativeDate(ago(40 * 60_000), now)).toEqual({ key: "dates.hours", values: { n: 1 } })
    expect(relativeDate(ago(5 * H), now)).toEqual({ key: "dates.hours", values: { n: 5 } })
  })

  it("says «ayer» for the calendar day before, and days after that", () => {
    expect(relativeDate(new Date(2026, 11, 7, 9, 0).getTime(), now)).toEqual({ key: "dates.yesterday" })
    expect(relativeDate(new Date(2026, 11, 5, 9, 0).getTime(), now)).toEqual({ key: "dates.days", values: { n: 3 } })
    expect(relativeDate(new Date(2026, 10, 8, 9, 0).getTime(), now)).toEqual({ key: "dates.days", values: { n: 30 } })
  })

  it("reads a trip from late last night as «ayer» just after midnight", () => {
    const justAfterMidnight = new Date(2026, 11, 8, 0, 10).getTime()
    expect(relativeDate(new Date(2026, 11, 7, 23, 50).getTime(), justAfterMidnight)).toEqual({ key: "dates.now" })
    expect(relativeDate(new Date(2026, 11, 7, 20, 0).getTime(), justAfterMidnight)).toEqual({
      key: "dates.hours",
      values: { n: 4 },
    })
  })
})

describe("absoluteDate", () => {
  it("is «day month · HH:mm» in the viewer's locale", () => {
    const ts = new Date(2026, 11, 8, 20, 15).getTime()
    const es = absoluteDate(ts, "es")
    expect(es).toMatch(/^8 dic\.? · 20:15$/)
    expect(absoluteDate(ts, "en")).toMatch(/Dec 8 · 20:15$|8 Dec · 20:15$/)
  })
})

describe("recentStopIds", () => {
  it("is the last n distinct destinations, newest first", () => {
    expect(recentStopIds(TRIPS, 6)).toEqual(["spawn", "puerto", "cumbre"])
    expect(recentStopIds(TRIPS, 2)).toEqual(["spawn", "puerto"])
    expect(recentStopIds([], 6)).toEqual([])
  })
})

describe("miniProjection", () => {
  it("has nothing to frame without stops", () => {
    expect(miniProjection([])).toBeNull()
  })

  it("keeps every stop inside the square, centred on the middle of the stops", () => {
    const pts = [{ x: -1000, z: -500 }, { x: 1000, z: 500 }, { x: 0, z: 0 }]
    const proj = miniProjection(pts)!
    for (const p of pts) {
      expect(proj.x(p.x)).toBeGreaterThan(0)
      expect(proj.x(p.x)).toBeLessThan(100)
      expect(proj.z(p.z)).toBeGreaterThan(0)
      expect(proj.z(p.z)).toBeLessThan(100)
    }
    expect(proj.x(0)).toBeCloseTo(50)
    expect(proj.z(0)).toBeCloseTo(50)
  })

  it("puts a single stop in the middle instead of dividing by zero", () => {
    const proj = miniProjection([{ x: 640, z: 220 }])!
    expect(proj.x(640)).toBeCloseTo(50)
    expect(proj.z(220)).toBeCloseTo(50)
  })
})
