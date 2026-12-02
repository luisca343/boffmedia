"use client"

import { useMemo } from "react"
import { usePokedexData } from "@/hooks/usePokedexData"
import type { Pokemon } from "@/types/Pokemon"
import { ALL_TYPES } from "../_utils/typeColors"
import { formTypes, useCatalogue } from "./useCatalogue"

export type GenStat = { gen: number; total: number; caught: number; seen: number }
export type TypeStat = { type: string; total: number; caught: number }
export type Tally = { total: number; caught: number }

export type DexBreakdown = {
  gens: GenStat[]
  types: TypeStat[]
  caughtDex: Set<number>
  seenDex: Set<number>
  shiny: number
  legendary: Tally
  ultraBeasts: Tally
  species: { total: number; caught: number; seen: number }
  /** Species that can be registered at all (the catalogue minus `undexable`). */
  dexable: Pokemon[]
}

const tagsOf = (p: Pokemon) => (p.forms?.[0]?.tags ?? []) as string[]

/** Dex keys are `dex:form`; a species counts as caught/seen when ANY of its forms is. */
function dexSet(keys: readonly string[] | undefined): Set<number> {
  const out = new Set<number>()
  for (const key of keys ?? []) {
    const dex = Number.parseInt(key.split(":")[0], 10)
    if (Number.isFinite(dex)) out.add(dex)
  }
  return out
}

/**
 * Species-level breakdown of the player's dex against the catalogue: per
 * generation, per type (base form), plus the tag-based tallies the goals use.
 * `null` until both the catalogue and the player's dex have loaded.
 */
export function useDexBreakdown(): { breakdown: DexBreakdown | null; catalogueReady: boolean } {
  const catalogue = useCatalogue()
  const { pokedexData } = usePokedexData()

  const breakdown = useMemo<DexBreakdown | null>(() => {
    if (!catalogue.length || !pokedexData) return null
    const caughtDex = dexSet(pokedexData.caughtPokemon)
    const seenDex = dexSet(pokedexData.seenPokemon)
    caughtDex.forEach((dex) => seenDex.add(dex))

    const dexable = catalogue.filter((p) => !tagsOf(p).includes("undexable"))
    const gens = new Map<number, GenStat>()
    const types = new Map<string, TypeStat>(ALL_TYPES.map((type) => [type, { type, total: 0, caught: 0 }]))
    const legendary: Tally = { total: 0, caught: 0 }
    const ultraBeasts: Tally = { total: 0, caught: 0 }
    let caught = 0
    let seen = 0

    for (const p of dexable) {
      const isCaught = caughtDex.has(p.dex)
      const isSeen = seenDex.has(p.dex)
      if (isCaught) caught++
      if (isSeen) seen++

      const gen = Number(p.generation) || 0
      if (gen > 0) {
        const g = gens.get(gen) ?? { gen, total: 0, caught: 0, seen: 0 }
        g.total++
        if (isCaught) g.caught++
        if (isSeen) g.seen++
        gens.set(gen, g)
      }

      for (const type of formTypes(p)) {
        const s = types.get(type)
        if (!s) continue
        s.total++
        if (isCaught) s.caught++
      }

      const tags = tagsOf(p)
      if (tags.includes("legendary") || tags.includes("mythical")) {
        legendary.total++
        if (isCaught) legendary.caught++
      }
      if (tags.includes("ultrabeast")) {
        ultraBeasts.total++
        if (isCaught) ultraBeasts.caught++
      }
    }

    return {
      gens: [...gens.values()].sort((a, b) => a.gen - b.gen),
      types: [...types.values()],
      caughtDex,
      seenDex,
      shiny: pokedexData.shinyCount ?? 0,
      legendary,
      ultraBeasts,
      species: { total: dexable.length, caught, seen },
      dexable,
    }
  }, [catalogue, pokedexData])

  return { breakdown, catalogueReady: catalogue.length > 0 }
}
