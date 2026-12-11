import { describe, expect, it } from "vitest"
import { classifyRarity } from "../../_utils/spawnRarity"
import { countUnits, isVariant, oneTilePerEntry, pokemonKey, tileKey } from "./biomeTiles"
import { matchesMoment } from "./momento"

const rows = [
  { dex: 16, form: "base", palette: "", percentage: 3.2, times: ["DAY"] },
  { dex: 16, form: "base", palette: "pink", percentage: 0.06, times: ["NIGHT"] },
  { dex: 946, form: "base", palette: "tangela", percentage: 0.16 },
  { dex: 24, form: "base", palette: "main_circular", percentage: 0.05, times: ["DAY"] },
  { dex: 24, form: "base", palette: "main_circular", percentage: 0.05, times: ["DAY"] },
  { dex: 24, form: "", palette: "none", percentage: 3 },
]

describe("biome tiles", () => {
  it("tells a variant from the plain form", () => {
    expect(isVariant(rows[0])).toBe(false)
    expect(isVariant(rows[5])).toBe(false)
    expect(isVariant(rows[1])).toBe(true)
  })

  it("keys a tile by species-form and, for a variant, palette", () => {
    expect(pokemonKey(rows[5])).toBe("24:base")
    expect(tileKey(rows[0])).toBe("16:base")
    expect(tileKey(rows[1])).toBe("16:base:pink")
  })

  it("counts Pokémon and variants apart, each once", () => {
    expect(countUnits(rows)).toEqual({ pokemon: 2, variants: 3 })
  })

  it("keeps one tile per entry", () => {
    expect(oneTilePerEntry(rows)).toHaveLength(5)
  })

  it("lets a night-only variant show at night while its day-only base does not", () => {
    const night = rows.filter((r) => matchesMoment(r.times, "night"))
    expect(night.map(tileKey)).toContain("16:base:pink")
    expect(night.map(tileKey)).not.toContain("16:base")
  })

  it("makes rarity bands add up to the group's Pokémon plus variants", () => {
    const tiles = oneTilePerEntry(rows)
    const bands = new Map<string, number>()
    for (const t of tiles) bands.set(classifyRarity(t.percentage), (bands.get(classifyRarity(t.percentage)) ?? 0) + 1)
    const units = countUnits(tiles)
    expect([...bands.values()].reduce((a, b) => a + b, 0)).toBe(units.pokemon + units.variants)
  })
})
