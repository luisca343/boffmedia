import { describe, expect, it } from "vitest"
import { ABILITY_MATCHUPS, abilityNotes } from "./abilityMatchups"

describe("abilityNotes", () => {
  it("B-93: Unown with Levitate is not affected by Ground", () => {
    const notes = abilityNotes({ abilities: ["Levitate"], hiddenAbilities: [] }, ["psychic"])
    expect(notes).toEqual([{ ability: "Levitate", hidden: false, matchup: { kind: "immune", types: ["ground"] } }])
  })

  it("B-94: Charizard (Blaze, Solar Power) has no note", () => {
    expect(abilityNotes({ abilities: ["Blaze"], hiddenAbilities: ["SolarPower"] }, ["fire", "flying"])).toEqual([])
  })

  it("Disguise is not one of the nine", () => {
    expect(abilityNotes({ abilities: ["Disguise"], hiddenAbilities: [] }, ["ghost", "fairy"])).toEqual([])
    expect(Object.keys(ABILITY_MATCHUPS)).toHaveLength(9)
  })

  it("a Flying type with Levitate is already immune, so there is nothing to say", () => {
    expect(abilityNotes({ abilities: ["Levitate"], hiddenAbilities: [] }, ["dragon", "flying"])).toEqual([])
  })

  it("keys match with or without spaces and flag hidden abilities", () => {
    const notes = abilityNotes({ abilities: ["Thick Fat"], hiddenAbilities: ["Dry Skin"] }, ["water"])
    expect(notes.map((n) => [n.ability, n.hidden, n.matchup.kind])).toEqual([
      ["Thick Fat", false, "half"],
      ["Dry Skin", true, "dry"],
    ])
  })

  it("never states a multiplier: only sentence kinds with types", () => {
    for (const m of Object.values(ABILITY_MATCHUPS)) expect(["immune", "half", "dry"]).toContain(m.kind)
  })

  it("nothing for a Pokémon without data or without typing", () => {
    expect(abilityNotes(undefined, ["fire"])).toEqual([])
    expect(abilityNotes({ abilities: ["Levitate"] }, [])).toEqual([])
  })
})
