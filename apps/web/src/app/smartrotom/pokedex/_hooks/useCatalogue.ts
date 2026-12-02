"use client"

import { useEffect } from "react"
import { usePokemonStore } from "@/stores/pokemonStore"
import type { Pokemon } from "@/types/Pokemon"

// The full species list is several MB; the home mounts more than one consumer of
// it, and the store action has no in-flight guard of its own.
let inFlight: Promise<void> | null = null

/** The species catalogue from the store, loaded once on first use. Empty until it lands. */
export function useCatalogue(): Pokemon[] {
  const allPokemon = usePokemonStore((state) => state.allPokemon)
  const fetchAllPokemon = usePokemonStore((state) => state.fetchAllPokemon)

  useEffect(() => {
    if (allPokemon.length > 0 || inFlight) return
    inFlight = fetchAllPokemon().finally(() => {
      inFlight = null
    })
  }, [allPokemon.length, fetchAllPokemon])

  return allPokemon
}

/** Types of a species' form (falls back to its first form), with empty slots dropped. */
export function formTypes(pokemon: Pokemon | undefined, form = "base"): string[] {
  if (!pokemon?.forms?.length) return []
  const match = pokemon.forms.find((f) => (f.name || "base") === form) ?? pokemon.forms[0]
  return ((match?.types ?? pokemon.forms[0]?.types ?? []) as (string | null | undefined)[])
    .filter((type): type is string => Boolean(type))
    .map((type) => type.toLowerCase())
}
