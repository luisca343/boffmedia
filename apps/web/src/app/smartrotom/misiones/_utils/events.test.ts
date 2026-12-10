import { describe, expect, it } from "vitest"
import {
  eventState,
  eventsByQuest,
  formatTimeLeft,
  fromLocalInput,
  isEventOpen,
  openEvents,
  parseEventErrors,
  toLocalInput,
  type BoardEvent,
} from "./events"

const NOW = Date.parse("2026-12-09T12:00:00.000Z")
const UNITS = { d: "d", h: "h", min: "min" }
const HOUR = 3_600_000
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString()

const event = (id: number, over: Partial<BoardEvent> = {}): BoardEvent => ({
  id,
  title: `Evento ${id}`,
  description: "",
  opensAt: iso(-HOUR),
  closesAt: iso(HOUR),
  closed: false,
  questIds: [id],
  ...over,
})

describe("isEventOpen (B-86, B-87)", () => {
  it("is open from opensAt up to, not including, closesAt", () => {
    expect(isEventOpen(event(1, { opensAt: iso(0) }), NOW)).toBe(true)
    expect(isEventOpen(event(1, { closesAt: iso(0) }), NOW)).toBe(false)
    expect(isEventOpen(event(1, { closesAt: iso(1) }), NOW)).toBe(true)
  })

  it("B-87: after closesAt the cached event stops counting, with no refetch", () => {
    const cached = event(1)
    expect(isEventOpen(cached, NOW)).toBe(true)
    expect(isEventOpen(cached, NOW + 2 * HOUR)).toBe(false)
  })

  it("B-87: an event closed early by staff is not open inside its window", () => {
    expect(isEventOpen(event(1, { closed: true }), NOW)).toBe(false)
  })

  it("is not open before it opens, or on a date it cannot read", () => {
    expect(isEventOpen(event(1, { opensAt: iso(HOUR), closesAt: iso(2 * HOUR) }), NOW)).toBe(false)
    expect(isEventOpen(event(1, { closesAt: "nope" }), NOW)).toBe(false)
  })

  it("openEvents keeps the open ones in order", () => {
    const list = [event(1), event(2, { closed: true }), event(3, { closesAt: iso(-1) }), event(4)]
    expect(openEvents(list, NOW).map((e) => e.id)).toEqual([1, 4])
  })
})

describe("eventState (the ledger's four states)", () => {
  it("names each state", () => {
    expect(eventState(event(1, { opensAt: iso(HOUR), closesAt: iso(2 * HOUR) }), NOW)).toBe("upcoming")
    expect(eventState(event(1), NOW)).toBe("open")
    expect(eventState(event(1, { closesAt: iso(-HOUR) }), NOW)).toBe("ended")
    expect(eventState(event(1, { closed: true }), NOW)).toBe("closed")
  })

  it("an event cut short is closed, not ended, even once its window has passed", () => {
    expect(eventState(event(1, { closed: true, closesAt: iso(-HOUR) }), NOW)).toBe("closed")
  })
})

describe("eventsByQuest: the merge into the paper derive", () => {
  it("maps every quest id to its event", () => {
    const a = event(1, { questIds: [10, 11] })
    const b = event(2, { questIds: [20] })
    const byQuest = eventsByQuest([a, b])
    expect(byQuest.get(10)).toBe(a)
    expect(byQuest.get(11)).toBe(a)
    expect(byQuest.get(20)).toBe(b)
    expect(byQuest.get(99)).toBeUndefined()
  })

  it("if two events ever hold a quest, the one that closes first wins", () => {
    const late = event(1, { questIds: [10], closesAt: iso(5 * HOUR) })
    const soon = event(2, { questIds: [10], closesAt: iso(HOUR) })
    expect(eventsByQuest([late, soon]).get(10)).toBe(soon)
    expect(eventsByQuest([soon, late]).get(10)).toBe(soon)
  })

  it("closed events marked nothing: only what openEvents lets through is merged", () => {
    const open = openEvents([event(1, { questIds: [10] }), event(2, { questIds: [11], closed: true })], NOW)
    const byQuest = eventsByQuest(open)
    expect(byQuest.has(10)).toBe(true)
    expect(byQuest.has(11)).toBe(false)
  })
})

describe("formatTimeLeft", () => {
  const left = (ms: number) => formatTimeLeft(iso(ms), NOW, UNITS)

  it("writes days and hours from a day up", () => {
    expect(left(2 * 24 * HOUR + 4 * HOUR)).toBe("2 d 4 h")
    expect(left(24 * HOUR)).toBe("1 d 0 h")
  })

  it("writes hours and minutes under a day", () => {
    expect(left(5 * HOUR + 12 * 60_000)).toBe("5 h 12 min")
    expect(left(HOUR)).toBe("1 h 0 min")
  })

  it("writes minutes under an hour", () => {
    expect(left(45 * 60_000)).toBe("45 min")
  })

  it("rounds up to the minute and never says 0 min", () => {
    expect(left(1)).toBe("1 min")
    expect(left(0)).toBe("1 min")
    expect(left(-5 * HOUR)).toBe("1 min")
    expect(left(60_001)).toBe("2 min")
  })

  it("uses the units it is given", () => {
    expect(formatTimeLeft(iso(26 * HOUR), NOW, { d: "días", h: "horas", min: "m" })).toBe("1 días 2 horas")
  })
})

describe("local date inputs", () => {
  it("round-trips an instant through the viewer's timezone to the minute", () => {
    const instant = new Date(2026, 11, 10, 10, 30).toISOString()
    expect(toLocalInput(instant)).toBe("2026-12-10T10:30")
    expect(fromLocalInput("2026-12-10T10:30")).toBe(instant)
  })

  it("gives empty strings for empty or invalid input", () => {
    expect(fromLocalInput("")).toBe("")
    expect(fromLocalInput("not a date")).toBe("")
    expect(toLocalInput("not a date")).toBe("")
  })
})

describe("parseEventErrors: a 400 lands under its field (B-85)", () => {
  it("reads the overlap message and the ids it names", () => {
    const text = "questIds: quests 3, 5 already sit in another open event"
    expect(parseEventErrors(text, "MISIONES_EVENT_QUESTS_OVERLAP")).toEqual([{ field: "questIds", kind: "clash", ids: [3, 5] }])
  })

  it("reads unknown quest ids", () => {
    expect(parseEventErrors("questIds: unknown quests 7, 9", "MISIONES_EVENT_QUESTS_UNKNOWN")).toEqual([{ field: "questIds", kind: "unknown", ids: [7, 9] }])
  })

  it("branches on the code, not on the wording of the message", () => {
    expect(parseEventErrors("reworded 4", "MISIONES_EVENT_QUESTS_OVERLAP")).toEqual([{ field: "questIds", kind: "clash", ids: [4] }])
    expect(parseEventErrors("questIds: quests 4 already sit in another open event")).toEqual([{ field: "questIds", kind: "invalid" }])
  })

  it("reads the date order message", () => {
    expect(parseEventErrors("closesAt debe ser posterior a opensAt")).toEqual([{ field: "closesAt", kind: "order" }])
  })

  it("splits the validation pipe's joined messages by field", () => {
    const text = "title must be longer than or equal to 1 characters; opensAt must be a valid ISO 8601 date string; questIds should not be empty"
    expect(parseEventErrors(text)).toEqual([
      { field: "title", kind: "invalid" },
      { field: "opensAt", kind: "invalid" },
      { field: "questIds", kind: "invalid" },
    ])
  })

  it("a message it cannot place goes to the form, and nothing gives nothing", () => {
    expect(parseEventErrors("something else")).toEqual([{ field: "form", kind: "invalid" }])
    expect(parseEventErrors(undefined)).toEqual([])
    expect(parseEventErrors("")).toEqual([])
  })
})
