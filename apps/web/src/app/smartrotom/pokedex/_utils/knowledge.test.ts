import { describe, expect, it } from "vitest"
import { PokedexStatus } from "../dexUtils"
import { knowledgeLevel, reveals, type Facet } from "./knowledge"

const ALL: Facet[] = ["name", "types", "description", "size", "effectiveness", "evolution", "spawns", "variants", "captureRate", "abilities", "ride", "breeding", "training", "stats", "moves"]

describe("knowledgeLevel", () => {
  it("maps each dex status to a level", () => {
    expect(knowledgeLevel(PokedexStatus.UNSEEN)).toBe("unseen")
    expect(knowledgeLevel(PokedexStatus.SEEN)).toBe("seen")
    expect(knowledgeLevel(PokedexStatus.CAUGHT)).toBe("caught")
    expect(knowledgeLevel(PokedexStatus.SHINY)).toBe("caught")
  })
})

describe("reveals", () => {
  it("shows nothing for an unseen Pokémon", () => {
    for (const facet of ALL) expect(reveals("unseen", facet)).toBe(false)
  })
  it("shows art, name and types, and what a sighting reveals, for a seen one", () => {
    for (const facet of ["name", "types", "description", "size", "effectiveness", "evolution", "spawns", "variants"] as Facet[]) expect(reveals("seen", facet)).toBe(true)
  })
  it("keeps the detailed data for a capture", () => {
    for (const facet of ["captureRate", "abilities", "ride", "breeding", "training", "stats", "moves"] as Facet[]) {
      expect(reveals("seen", facet)).toBe(false)
      expect(reveals("caught", facet)).toBe(true)
    }
  })
  it("shows everything for a captured one", () => {
    for (const facet of ALL) expect(reveals("caught", facet)).toBe(true)
  })
})
