import { describe, expect, it } from "vitest"
import type { Pokemon } from "@/types/Pokemon"
import { hasAbilityData, narrowByLearners, toLearners } from "./listFilters"

const mon = (dex: number, abilities?: string[]) =>
  ({ dex, name: `n${dex}`, forms: [{ name: "base", abilities: abilities ? { abilities, hiddenAbilities: [] } : undefined }] }) as unknown as Pokemon

const rows = [
  { p: mon(6, ["Blaze"]), form: "base", type: "fire" },
  { p: mon(4, ["Blaze"]), form: "base", type: "fire" },
  { p: mon(7, ["Torrent"]), form: "base", type: "water" },
  { p: mon(201), form: "base", type: "psychic" },
]

describe("narrowByLearners", () => {
  it("B-102: a move filter keeps its learners and ANDs with a type narrowed beforehand", () => {
    const flamethrower = toLearners([{ speciesID: 6 }, { speciesID: 7, form: "base" }, { speciesID: 9 }])
    const fire = rows.filter((r) => r.type === "fire")
    const out = narrowByLearners(fire, "species", flamethrower, null)
    expect(out.rows.map((r) => r.p.dex)).toEqual([6])
    expect(out.noData).toBe(0)
  })

  it("with no filter or an answer still loading the rows are untouched", () => {
    expect(narrowByLearners(rows, "species", null, null).rows).toHaveLength(4)
  })

  it("an empty answer is an empty list, not an unfiltered one", () => {
    expect(narrowByLearners(rows, "species", toLearners([]), null).rows).toHaveLength(0)
  })

  it("B-103: an ability filter leaves out species with no ability data and counts them", () => {
    const blaze = toLearners([{ speciesID: 6 }, { speciesID: 4 }])
    const out = narrowByLearners(rows, "species", null, blaze)
    expect(out.rows.map((r) => r.p.dex)).toEqual([6, 4])
    expect(out.noData).toBe(1)
  })

  it("both filters AND together", () => {
    const out = narrowByLearners(rows, "species", toLearners([{ speciesID: 6 }, { speciesID: 7 }]), toLearners([{ speciesID: 6 }, { speciesID: 4 }]))
    expect(out.rows.map((r) => r.p.dex)).toEqual([6])
  })

  it("by form only that form counts; by species any form does", () => {
    const mega = toLearners([{ speciesID: 6, form: "megax" }])
    const formRows = [
      { p: mon(6, ["Blaze"]), form: "base" },
      { p: mon(6, ["Blaze"]), form: "megax" },
    ]
    expect(narrowByLearners(formRows, "forms", mega, null).rows.map((r) => r.form)).toEqual(["megax"])
    expect(narrowByLearners(formRows, "species", mega, null).rows).toHaveLength(2)
  })
})

describe("hasAbilityData", () => {
  it("is false without a list and true with one", () => {
    expect(hasAbilityData(mon(1), "base")).toBe(false)
    expect(hasAbilityData(mon(1, ["Overgrow"]), "base")).toBe(true)
  })
})
