import { describe, expect, it } from "vitest"
import { ALL_TYPES } from "../../_utils/typeColors"
import { answerFor, attacksFor, formatMultiplier, parseTypes, pickType, TONES } from "./effectiveness"

describe("answerFor", () => {
  it("B-90: Fuego / Volador puts every type in exactly one place", () => {
    const a = answerFor(["fire", "flying"])
    expect(a.weak).toEqual([
      { m: 4, types: ["rock"] },
      { m: 2, types: ["water", "electric"] },
    ])
    expect(a.resists).toEqual([
      { m: 0.5, types: ["fire", "fighting", "steel", "fairy"] },
      { m: 0.25, types: ["grass", "bug"] },
    ])
    expect(a.immune).toEqual(["ground"])
    const all = [...a.weak.flatMap((g) => g.types), ...a.resists.flatMap((g) => g.types), ...a.immune, ...a.neutral]
    expect([...all].sort()).toEqual([...ALL_TYPES].sort())
    expect(new Set(all).size).toBe(ALL_TYPES.length)
  })

  it("B-91: no typing in the chart is free of weaknesses, so the empty branch is only a render guard", () => {
    for (const a of ALL_TYPES) expect(answerFor([a]).weak.length).toBeGreaterThan(0)
  })

  it("every typing, one or two types, keeps the exactly-one-place rule", () => {
    for (const a of ALL_TYPES) {
      for (const b of [undefined, ...ALL_TYPES.filter((x) => x !== a)]) {
        const r = answerFor(b ? [a, b] : [a])
        const all = [...r.weak.flatMap((g) => g.types), ...r.resists.flatMap((g) => g.types), ...r.immune, ...r.neutral]
        expect(all).toHaveLength(ALL_TYPES.length)
        expect(new Set(all).size).toBe(ALL_TYPES.length)
      }
    }
  })
})

describe("attacksFor", () => {
  it("B-92: Fuego hits hard, little, and nothing", () => {
    const a = attacksFor("fire")
    expect(a.strong).toEqual(["grass", "ice", "bug", "steel"])
    expect(a.weak).toEqual(["fire", "water", "rock", "dragon"])
    expect(a.none).toEqual([])
    expect(attacksFor("normal").none).toEqual(["ghost"])
  })
})

describe("formatMultiplier", () => {
  it("B-95: one notation, decimal comma in es and point in en, no half or quarter glyph", () => {
    const m = [4, 2, 1, 0.5, 0.25, 0]
    expect(m.map((x) => formatMultiplier(x, "es"))).toEqual(["×4", "×2", "×1", "×0,5", "×0,25", "×0"])
    expect(m.map((x) => formatMultiplier(x, "en"))).toEqual(["×4", "×2", "×1", "×0.5", "×0.25", "×0"])
    expect(JSON.stringify(TONES)).not.toMatch(/[\u00bd\u00bc]/)
  })
})

describe("picking", () => {
  it("fills the free slot, replaces slot 2 when full, and removes a picked type down to nothing", () => {
    expect(pickType([], "fire")).toEqual(["fire"])
    expect(pickType(["fire"], "flying")).toEqual(["fire", "flying"])
    expect(pickType(["fire", "flying"], "rock")).toEqual(["fire", "rock"])
    expect(pickType(["fire", "rock"], "rock")).toEqual(["fire"])
    expect(pickType(["fire"], "fire")).toEqual([])
  })
  it("parses ?tipos= into up to two known distinct types", () => {
    expect(parseTypes("Fire,flying,rock")).toEqual(["fire", "flying"])
    expect(parseTypes("fire,fire,zzz")).toEqual(["fire"])
    expect(parseTypes(null)).toEqual([])
  })
})
