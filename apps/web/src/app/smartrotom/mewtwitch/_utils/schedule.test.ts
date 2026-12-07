import { describe, expect, it } from "vitest"
import type { TwitchScheduleSegment } from "../types"
import { nextSegment, usualSlot } from "./schedule"

let n = 0
const seg = (start: string, extra: Partial<TwitchScheduleSegment> = {}): TwitchScheduleSegment => ({
  id: String(++n),
  start_time: start,
  end_time: null,
  title: "Directo",
  canceled_until: null,
  category: null,
  is_recurring: true,
  ...extra,
})

describe("usualSlot", () => {
  it("returns the days and time two recurring segments share", () => {
    // 2026-01-05 is a Monday, 2026-01-07 a Wednesday
    const slot = usualSlot([seg("2026-01-05T18:00:00Z"), seg("2026-01-07T18:00:00Z")], "UTC")
    expect(slot).toEqual({ days: [1, 3], time: "18:00" })
  })

  it("is null when no two segments share a start time", () => {
    expect(usualSlot([seg("2026-01-05T18:00:00Z"), seg("2026-01-07T19:00:00Z")], "UTC")).toBeNull()
  })

  it("is null for a single segment or none", () => {
    expect(usualSlot([seg("2026-01-05T18:00:00Z")], "UTC")).toBeNull()
    expect(usualSlot([], "UTC")).toBeNull()
  })

  it("ignores one-off and canceled segments", () => {
    const slot = usualSlot(
      [
        seg("2026-01-05T18:00:00Z"),
        seg("2026-01-07T18:00:00Z", { is_recurring: false }),
        seg("2026-01-09T18:00:00Z", { canceled_until: "2026-01-10T00:00:00Z" }),
      ],
      "UTC",
    )
    expect(slot).toBeNull()
  })

  it("reads the start time in the given zone", () => {
    const slot = usualSlot([seg("2026-01-05T18:00:00Z"), seg("2026-01-07T18:00:00Z")], "Asia/Tokyo")
    expect(slot).toEqual({ days: [2, 4], time: "03:00" })
  })

  it("picks the time shared by the most segments", () => {
    const slot = usualSlot(
      [
        seg("2026-01-05T18:00:00Z"),
        seg("2026-01-06T18:00:00Z"),
        seg("2026-01-07T18:00:00Z"),
        seg("2026-01-05T10:00:00Z"),
        seg("2026-01-06T10:00:00Z"),
      ],
      "UTC",
    )
    expect(slot).toEqual({ days: [1, 2, 3], time: "18:00" })
  })
})

describe("nextSegment", () => {
  it("skips canceled segments", () => {
    const a = seg("2026-01-05T18:00:00Z", { canceled_until: "2026-01-06T00:00:00Z" })
    const b = seg("2026-01-07T18:00:00Z")
    expect(nextSegment([a, b])).toBe(b)
    expect(nextSegment([a])).toBeNull()
  })
})
