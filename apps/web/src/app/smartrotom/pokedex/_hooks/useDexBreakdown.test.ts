import { describe, expect, it } from "vitest"
import type { Pokemon } from "@/types/Pokemon"
import { collectibleForms, preferredRegisteredForm } from "./useDexBreakdown"

const charizard: Pokemon = {
  dex: 6,
  name: "Charizard",
  generation: 1,
  defaultForms: ["base"],
  forms: [
    { name: "base", index: 0, rank: { ranking: 0, type1: "fire", type2: "flying", tier: "" } },
    { name: "megax", index: 1, rank: { ranking: 0, type1: "fire", type2: "dragon", tier: "" }, tags: ["temp", "mega"] },
  ],
}

describe("preferredRegisteredForm", () => {
  it("opens a registered Mega Charizard X from the species grid even though it is excluded from form completion", () => {
    expect(collectibleForms(charizard)).toEqual(["base"])
    expect(preferredRegisteredForm(charizard, new Set(["6:megax"]), new Set(["6:base"]))).toBe("megax")
    expect(preferredRegisteredForm(charizard, new Set(), new Set(["6:megax"]))).toBe("megax")
  })

  it("keeps the normal entry when the base form is caught or the species has no registration", () => {
    expect(preferredRegisteredForm(charizard, new Set(["6:megax", "6:base"]), new Set())).toBe("base")
    expect(preferredRegisteredForm(charizard, undefined, undefined)).toBe("base")
  })
})
