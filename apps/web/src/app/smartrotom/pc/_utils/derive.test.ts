import { describe, expect, it } from "vitest"
import type { ExtendedPokemonW } from "../_types/pc.types"
import { bestStats, compareMax, statTotal, typesOf } from "./derive"

const p = (stats: number[], over: Partial<ExtendedPokemonW> = {}) =>
  ({ dex: 25, species: "Pikachu", name: "Pikachu", stats, ...over }) as ExtendedPokemonW

describe("typesOf", () => {
  it("drops empty-string types from the payload", () => {
    expect(typesOf(p([], { types: ["Fire", ""] }), undefined)).toEqual(["fire"])
  })
  it("falls back to the species form when the payload types are all empty", () => {
    const species = { 25: { forms: [{ name: "", types: ["Electric", ""] }] } } as never
    expect(typesOf(p([], { types: [""] }), species)).toEqual(["electric"])
  })
})

describe("compare scale", () => {
  const mons = [{ pokemon: p([10, 20, 30, 40, 50, 120]) }, { pokemon: p([60, 20, 30, 40, 50, 60]) }]
  it("is the highest stat among the picks", () => {
    expect(compareMax(mons)).toBe(120)
  })
  it("marks a strict best only; a tie marks none", () => {
    expect(bestStats(mons, (x) => x.stats[0])).toEqual([false, true])
    expect(bestStats(mons, (x) => x.stats[1])).toEqual([false, false])
    expect(bestStats(mons, statTotal)).toEqual([true, false])
  })
})
