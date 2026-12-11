import { describe, expect, it } from "vitest"
import { anyTimes, matchesMoment, momentoFromSlots, momentoParam, parseMomento } from "./momento"

describe("parseMomento (D23)", () => {
  it("accepts the four parts of the day and Todo", () => {
    expect(parseMomento("morning")).toBe("morning")
    expect(parseMomento("day")).toBe("day")
    expect(parseMomento("dusk")).toBe("dusk")
    expect(parseMomento("night")).toBe("night")
    expect(parseMomento("all")).toBe("all")
  })

  it("ignores an unknown, empty or missing value", () => {
    expect(parseMomento("now")).toBe("all")
    expect(parseMomento("NIGHT")).toBe("all")
    expect(parseMomento("")).toBe("all")
    expect(parseMomento(null)).toBe("all")
    expect(parseMomento(undefined)).toBe("all")
  })

  it("writes Todo back as no parameter", () => {
    expect(momentoParam("all")).toBeNull()
    expect(momentoParam("night")).toBe("night")
  })
})

describe("matchesMoment (B-105)", () => {
  it("keeps a row with a night slot and a row with no times under De noche", () => {
    expect(matchesMoment(["NIGHT"], "night")).toBe(true)
    expect(matchesMoment(["MIDNIGHT"], "night")).toBe(true)
    expect(matchesMoment([], "night")).toBe(true)
    expect(matchesMoment(undefined, "night")).toBe(true)
  })

  it("drops a row whose times all fall elsewhere", () => {
    expect(matchesMoment(["DAY", "MORNING"], "night")).toBe(false)
    expect(matchesMoment(["DUSK"], "day")).toBe(false)
  })

  it("keeps a row when any one of its times matches, and reads lower case", () => {
    expect(matchesMoment(["DAY", "NIGHT"], "night")).toBe(true)
    expect(matchesMoment(["dawn"], "morning")).toBe(true)
    expect(matchesMoment(["AFTERNOON"], "day")).toBe(true)
    expect(matchesMoment(["MIDDAY"], "day")).toBe(true)
  })

  it("Todo keeps every row", () => {
    expect(matchesMoment(["NIGHT"], "all")).toBe(true)
    expect(matchesMoment(undefined, "all")).toBe(true)
  })
})

describe("anyTimes (B-124)", () => {
  it("is false when no row carries times, as an old API answers", () => {
    expect(anyTimes([{}, { times: [] }, { times: undefined }])).toBe(false)
    expect(anyTimes([])).toBe(false)
  })

  it("is true as soon as one row carries a time", () => {
    expect(anyTimes([{}, { times: ["DAY"] }])).toBe(true)
  })
})

describe("momentoFromSlots (the hour the game is in)", () => {
  it("maps one slot to its part of the day", () => {
    expect(momentoFromSlots(["NIGHT"])).toBe("night")
    expect(momentoFromSlots(["MIDNIGHT"])).toBe("night")
    expect(momentoFromSlots(["MIDDAY"])).toBe("day")
    expect(momentoFromSlots(["AFTERNOON"])).toBe("day")
    expect(momentoFromSlots(["DUSK"])).toBe("dusk")
    expect(momentoFromSlots(["DAWN"])).toBe("morning")
  })

  it("reads overlapping slots as one part when they agree (DAWN + MORNING)", () => {
    expect(momentoFromSlots(["DAWN", "MORNING"])).toBe("morning")
    expect(momentoFromSlots(["NIGHT", "MIDNIGHT"])).toBe("night")
  })

  it("lets the part holding most slots win and a tie go to the later part", () => {
    expect(momentoFromSlots(["DAWN", "MORNING", "DAY"])).toBe("morning")
    expect(momentoFromSlots(["DAY", "MIDDAY", "AFTERNOON", "DUSK"])).toBe("day")
    expect(momentoFromSlots(["DUSK", "NIGHT"])).toBe("night")
    expect(momentoFromSlots(["MORNING", "DAY"])).toBe("day")
  })

  it("is case-insensitive and says nothing without a recognisable slot", () => {
    expect(momentoFromSlots(["night"])).toBe("night")
    expect(momentoFromSlots([])).toBeNull()
    expect(momentoFromSlots(null)).toBeNull()
    expect(momentoFromSlots(undefined)).toBeNull()
    expect(momentoFromSlots(["TEATIME"])).toBeNull()
  })
})
