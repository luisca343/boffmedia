import { describe, expect, it } from "vitest"
import type { Pokemon } from "@/types/Pokemon"
import { behaviourLine, eggGroupKey, eggPartners, evYieldList, experienceGroupKey, rideLines } from "./entryFacts"

const sp = (dex: number, eggGroups?: string[]) => ({ name: `s${dex}`, dex, forms: [{ eggGroups }] }) as unknown as Pokemon

describe("rideLines", () => {
  it("Charizard: rides yes, flies yes, surfs no", () => {
    expect(rideLines({ rideable: true, canFly: true, canSurf: false, canRideShoulder: false })).toEqual({ ride: "yes", fly: "yes", surf: "no" })
  })
  it("a missing movement object is unknown on every line", () => {
    expect(rideLines(undefined)).toEqual({ ride: "unknown", fly: "unknown", surf: "unknown" })
  })
})

describe("behaviourLine", () => {
  it("shows 80 / 0 / 20 as is", () => {
    expect(behaviourLine({ timid: 80, passive: 0, aggressive: 20 })).toEqual({ flee: 80, ignore: 0, attack: 20 })
  })
  it("null when absent or partial", () => {
    expect(behaviourLine(undefined)).toBeNull()
    expect(behaviourLine({ timid: 1 } as never)).toBeNull()
  })
})

describe("names", () => {
  it("normalises egg and experience groups across spellings", () => {
    expect(eggGroupKey("Water 1")).toBe("water1")
    expect(eggGroupKey("WATER_1")).toBe("water1")
    expect(eggGroupKey("WATER_ONE")).toBe("water1")
    expect(eggGroupKey("WATER_THREE")).toBe("water3")
    expect(experienceGroupKey("MEDIUM_SLOW")).toBe("mediumslow")
    expect(experienceGroupKey(undefined)).toBeNull()
  })
})

describe("evYieldList", () => {
  it("keeps the in-game order and drops zeros", () => {
    expect(evYieldList({ speed: 1, specialAttack: 3, hp: 0 })).toEqual([
      { stat: "specialAttack", value: 3 },
      { stat: "speed", value: 1 },
    ])
  })
  it("null when there is no data object", () => {
    expect(evYieldList(undefined)).toBeNull()
  })
})

describe("eggPartners", () => {
  const cat = [sp(1, ["Monster", "Grass"]), ...Array.from({ length: 20 }, (_, i) => sp(10 + i, ["Field"])), sp(50, ["Undiscovered"]), sp(60, ["Ditto"]), sp(70)]
  it("first 12 by dex and the rest counted", () => {
    const r = eggPartners(cat, ["FIELD"], 6)
    expect(r.partners).toHaveLength(12)
    expect(r.partners[0].dex).toBe(10)
    expect(r.more).toBe(8)
    expect(r.ditto).toBe(true)
    expect(r.noEggs).toBeNull()
  })
  it("Undiscovered cannot breed", () => {
    const r = eggPartners(cat, ["Undiscovered"], 50)
    expect(r.noEggs).toBe("undiscovered")
    expect(r.partners).toEqual([])
    expect(r.ditto).toBe(false)
  })
  it("a species with no group data has no partners and no Ditto line", () => {
    const r = eggPartners(cat, undefined, 70)
    expect(r.groups).toEqual([])
    expect(r.partners).toEqual([])
    expect(r.ditto).toBe(false)
  })
  it("Ditto pairs with every breedable species", () => {
    expect(eggPartners(cat, ["Ditto"], 60).partners.length).toBe(12)
  })
})
