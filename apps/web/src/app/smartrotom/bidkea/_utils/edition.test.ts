import { describe, expect, it } from "vitest"
import type { BidkeaEdition } from "../_hooks/apiTypes"
import { addManyToCesta, addToCesta, revalidateCesta, setCestaQty } from "./cesta"
import { editionAddBlock, editionLeft, editionPctGone, editionState, padEditionNumber, timeLeftText } from "./edition"

const NOW = Date.parse("2026-12-15T12:00:00Z")
const HOUR = 3_600_000

const run = (over: Partial<BidkeaEdition> = {}): BidkeaEdition => ({
  slug: "lapras",
  serie: "Edición de invierno",
  tirada: 50,
  taken: 36,
  startsAt: new Date(NOW - 24 * HOUR).toISOString(),
  endsAt: new Date(NOW + 54 * HOUR).toISOString(),
  soldOutAt: null,
  mine: null,
  ...over,
})

describe("editionState", () => {
  it("is on sale inside the window with units left", () => {
    expect(editionState(run(), NOW)).toBe("onSale")
  })

  it("is upcoming before it opens and on sale from the very second it does", () => {
    const opens = run({ startsAt: new Date(NOW + 1000).toISOString() })
    expect(editionState(opens, NOW)).toBe("upcoming")
    expect(editionState(opens, NOW + 1000)).toBe("onSale")
  })

  it("is closed once the end passes with units left (RF-65), from the end itself", () => {
    const ends = run({ endsAt: new Date(NOW).toISOString() })
    expect(editionState(ends, NOW - 1)).toBe("onSale")
    expect(editionState(ends, NOW)).toBe("closed")
  })

  it("is sold out when every unit is taken, whatever the clock says", () => {
    expect(editionState(run({ taken: 50 }), NOW)).toBe("soldOut")
    expect(editionState(run({ taken: 50, endsAt: new Date(NOW - HOUR).toISOString() }), NOW)).toBe("soldOut")
  })

  it("is the player's own before anything else", () => {
    expect(editionState(run({ taken: 50, mine: { number: 7, boughtAt: null } }), NOW)).toBe("mine")
  })
})

describe("stock and numbers", () => {
  it("counts what is left and how much of the bar is filled", () => {
    expect(editionLeft(run())).toBe(14)
    expect(editionPctGone(run())).toBe(72)
    expect(editionLeft(run({ taken: 60 }))).toBe(0)
    expect(editionPctGone(run({ taken: 60 }))).toBe(100)
  })

  it("pads the number to the run's width, at least two digits", () => {
    expect(padEditionNumber(7, 40)).toBe("07")
    expect(padEditionNumber(7, 100)).toBe("007")
    expect(padEditionNumber(12, 9)).toBe("12")
  })
})

describe("timeLeftText", () => {
  it("says days and hours, then hours and minutes, then minutes", () => {
    expect(timeLeftText(run().endsAt, NOW)).toEqual({ key: "days", values: { days: 2, hours: 6 } })
    expect(timeLeftText(new Date(NOW + 5 * HOUR + 12 * 60_000).toISOString(), NOW)).toEqual({
      key: "hours",
      values: { hours: 5, minutes: 12 },
    })
    expect(timeLeftText(new Date(NOW + 30_000).toISOString(), NOW)).toEqual({ key: "minutes", values: { minutes: 1 } })
  })

  it("is null once the moment has passed", () => {
    expect(timeLeftText(new Date(NOW).toISOString(), NOW)).toBeNull()
    expect(timeLeftText("not a date", NOW)).toBeNull()
  })
})

describe("editionAddBlock", () => {
  it("says why a numbered piece cannot be added, or null", () => {
    expect(editionAddBlock(run(), NOW, false)).toBeNull()
    expect(editionAddBlock(run(), NOW, true)).toBe("inCesta")
    expect(editionAddBlock(run({ taken: 50 }), NOW, false)).toBe("soldOut")
    expect(editionAddBlock(run({ endsAt: new Date(NOW - 1).toISOString() }), NOW, false)).toBe("closed")
    expect(editionAddBlock(run({ startsAt: new Date(NOW + HOUR).toISOString() }), NOW, false)).toBe("upcoming")
    expect(editionAddBlock(run({ mine: { number: 3, boughtAt: "2026-11-28T10:00:00Z" } }), NOW, false)).toBe("owned")
  })
})

describe("one per player in the cesta (RF-61)", () => {
  const numbered = new Set(["lapras"])
  const catalogue = [
    { slug: "lapras", price: 1800 },
    { slug: "sofa", price: 1150 },
  ]

  it("adds a numbered piece as one unit, and adding it again changes nothing", () => {
    const once = addToCesta([], "lapras", 3, numbered)
    expect(once).toEqual([{ slug: "lapras", qty: 1 }])
    expect(addToCesta(once, "lapras", 1, numbered)).toEqual([{ slug: "lapras", qty: 1 }])
    // A regular piece still merges.
    expect(addToCesta(addToCesta([], "sofa", 1, numbered), "sofa", 2, numbered)).toEqual([{ slug: "sofa", qty: 3 }])
  })

  it("never lets a numbered line grow, from a stepper, a stored cesta or an ambiente", () => {
    expect(setCestaQty([{ slug: "lapras", qty: 1 }], "lapras", 4, numbered)).toEqual([{ slug: "lapras", qty: 1 }])
    expect(revalidateCesta([{ slug: "lapras", qty: 5 }], catalogue, numbered).lines).toEqual([{ slug: "lapras", qty: 1 }])
    const { lines } = addManyToCesta([], [{ slug: "lapras", qty: 2, name: "Lapras" }], catalogue, numbered)
    expect(lines).toEqual([{ slug: "lapras", qty: 1 }])
  })
})
