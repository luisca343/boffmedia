import { describe, expect, it } from "vitest"
import type { ExtendedPokemonW } from "@/types/dto/pc-pokemon.dto"
import { buildShowdown, showdownSet, showdownSpecies, type EnSpeciesTable } from "./showdown"

const table: EnSpeciesTable = new Map([
  ["mrmime", "Mr. Mime"],
  ["nidoranfemale", "Nidoran♀"],
  ["raichu", "Raichu"],
  ["pikachu", "Pikachu"],
])

const mon = (o: Record<string, unknown>) =>
  ({ dex: 1, species: "Pikachu", form: "", palette: "none", name: "", level: 50, nature: "Timid",
     ability: "Static", item: "item.pixelmon.light_ball", moves: ["Thunderbolt", { name: "Volt Switch" }, null],
     ivs: [31, 31, 31, 31, 31, 31], evs: [0, 0, 0, 252, 4, 252], ...o }) as unknown as ExtendedPokemonW

describe("showdown", () => {
  it("builds a full set with English names", () => {
    expect(showdownSet(mon({ palette: "shiny", gender: "Male" }), table)).toBe(
      [
        "Pikachu (M) @ Light Ball",
        "Ability: Static",
        "Level: 50",
        "Shiny: Yes",
        "EVs: 252 SpA / 4 SpD / 252 Spe",
        "Timid Nature",
        "- Thunderbolt",
        "- Volt Switch",
      ].join("\n"),
    )
  })

  it("omits level 100, no item and perfect IVs; lists imperfect IVs", () => {
    const out = showdownSet(mon({ level: 100, item: "", ivs: [31, 0, 31, 31, 31, 31], evs: [] }), table)
    expect(out).not.toContain("Level:")
    expect(out).not.toContain("@")
    expect(out).toContain("IVs: 0 Atk")
  })

  it("uses the en display name and falls back to the raw species", () => {
    expect(showdownSpecies(mon({ species: "MrMime" }), table)).toBe("Mr. Mime")
    expect(showdownSpecies(mon({ species: "Zzzmon" }), table)).toBe("Zzzmon")
  })

  it("overrides Nidoran and regional forms", () => {
    expect(showdownSpecies(mon({ species: "NidoranFemale" }), table)).toBe("Nidoran-F")
    expect(showdownSpecies(mon({ species: "NidoranMale" }), table)).toBe("Nidoran-M")
    expect(showdownSpecies(mon({ species: "Raichu", form: "alolan" }), table)).toBe("Raichu-Alola")
    expect(showdownSpecies(mon({ species: "Raichu", form: "mega" }), table)).toBe("Raichu-Mega")
    expect(showdownSpecies(mon({ species: "Raichu", form: "normal" }), table)).toBe("Raichu")
  })

  it("separates sets with a blank line", () => {
    expect(buildShowdown([mon({}), mon({})], table).split("\n\n")).toHaveLength(2)
  })
})
