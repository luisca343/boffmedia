/**
 * How the biome page counts. The API answers one row per (method, species, form, palette), each with its
 * own rarity and time slots, and the page draws one tile per row. A row with a palette is a VARIANT of a
 * Pokémon; any other row is a Pokémon (species-form). The two are separate units on every number on the
 * page, so a group's Pokémon + variants always equals its tiles, and so do its rarity bands.
 */

export type BiomeRow = { dex: number; form?: string; palette?: string }

/** A row with a real palette; an empty or `none` palette is the plain form. */
export function isVariant(row: BiomeRow): boolean {
  return Boolean(row.palette) && row.palette !== "none"
}

/** species-form: what the player's Pokédex status, favourites and the entry page are keyed by. */
export function pokemonKey(row: BiomeRow): string {
  return `${row.dex}:${row.form || "base"}`
}

/** One tile: species-form, plus the palette for a variant. */
export function tileKey(row: BiomeRow): string {
  return isVariant(row) ? `${pokemonKey(row)}:${row.palette}` : pokemonKey(row)
}

export type Units = { pokemon: number; variants: number }

/** Distinct Pokémon and distinct variants among rows (a tile that appears twice counts once). */
export function countUnits(rows: Iterable<BiomeRow>): Units {
  const pokemon = new Set<string>()
  const variants = new Set<string>()
  for (const row of rows) (isVariant(row) ? variants : pokemon).add(tileKey(row))
  return { pokemon: pokemon.size, variants: variants.size }
}

/** The rows of a list with at most one per tile, first one wins (the list is sorted most likely first). */
export function oneTilePerEntry<T extends BiomeRow>(rows: readonly T[]): T[] {
  const seen = new Set<string>()
  return rows.filter((row) => {
    const key = tileKey(row)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
