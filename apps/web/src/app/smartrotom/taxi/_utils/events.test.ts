import { describe, expect, it } from "vitest"
import type { EnrichedStop } from "../_types"
import { attachEvents, endsMsg, type HuntSource } from "./events"
import { withEvents } from "./stops"

const NOW = Date.parse("2026-12-14T12:00:00Z")
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString()

const STOPS = [
  { id: "spawn", x: 0, z: 0 },
  { id: "mercado_bidkea", x: 640, z: 220 },
  { id: "cumbre_helada", x: -420, z: -3260 },
]

const hunt = (over: Partial<HuntSource> = {}): HuntSource => ({
  id: 1,
  title: "Safari de Dratini",
  type: "caza",
  coordsX: 600,
  coordsZ: 300,
  radius: 320,
  closesAt: at(130),
  ...over,
})

describe("attachEvents", () => {
  it("attaches a hunt to the nearest stop with a rounded distance", () => {
    const [e] = attachEvents([hunt()], STOPS, NOW)
    expect(e.stopId).toBe("mercado_bidkea")
    expect(e.distance).toBe(Math.round(Math.hypot(40, 80)))
    expect(e.radius).toBe(320)
  })

  it("drops an event that has no place, is not a hunt, or has already closed", () => {
    const list = [
      hunt({ id: 1, coordsX: null }),
      hunt({ id: 2, coordsZ: undefined }),
      hunt({ id: 3, type: "construccion" }),
      hunt({ id: 4, closesAt: at(0) }),
      hunt({ id: 5, closesAt: at(-5) }),
      hunt({ id: 6 }),
    ]
    expect(attachEvents(list, STOPS, NOW).map((e) => e.id)).toEqual([6])
  })

  it("drops an event with no end date (owner: a place and an end date)", () => {
    expect(attachEvents([hunt({ closesAt: null })], STOPS, NOW)).toEqual([])
    expect(endsMsg(null)).toBeNull()
  })

  it("counts whole minutes left, never less than one, and puts what closes first first", () => {
    const out = attachEvents(
      [hunt({ id: 1, closesAt: at(130) }), hunt({ id: 2, closesAt: new Date(NOW + 20_000).toISOString() }), hunt({ id: 3, closesAt: null }), hunt({ id: 4, closesAt: at(42) })],
      STOPS,
      NOW,
    )
    expect(out.map((e) => [e.id, e.minutesLeft])).toEqual([
      [2, 1],
      [4, 42],
      [1, 130],
    ])
  })

  it("has no stop to attach to when there are no stops", () => {
    expect(attachEvents([hunt()], [], NOW)).toEqual([])
  })

  it("draws no circle for a hunt without a radius", () => {
    expect(attachEvents([hunt({ radius: null })], STOPS, NOW)[0].radius).toBeNull()
  })
})

describe("endsMsg", () => {
  it("says «termina en 2 h 10 m» and «termina en 42 min» through the countdown keys", () => {
    expect(endsMsg(130)).toEqual({ key: "events.endsIn", values: { when: { key: "countdown.hoursMinutes", values: { hours: 2, minutes: 10 } } } })
    expect(endsMsg(42)).toEqual({ key: "events.endsIn", values: { when: { key: "countdown.minutes", values: { minutes: 42 } } } })
    expect(endsMsg(120)).toEqual({ key: "events.endsIn", values: { when: { key: "countdown.hours", values: { hours: 2 } } } })
  })
})

describe("withEvents", () => {
  const stop = (id: string) => ({ id, x: 0, z: 0, name: id, code: id, here: false, unaffordable: false }) as EnrichedStop
  it("flags the stop that has a hunt, the one closing first, and leaves the rest alone", () => {
    const events = attachEvents([hunt({ id: 1, closesAt: at(130) }), hunt({ id: 2, closesAt: at(42) })], STOPS, NOW)
    const out = withEvents([stop("spawn"), stop("mercado_bidkea")], events)
    expect(out[0].event).toBeUndefined()
    expect(out[1].event?.id).toBe(2)
  })
})
