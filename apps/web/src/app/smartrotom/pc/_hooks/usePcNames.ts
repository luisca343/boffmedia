"use client"

import { useEffect, useMemo, useSyncExternalStore } from "react"
import { useLocale, useTranslations } from "next-intl"
import { esAbility, esMove, esSpecies, loadEsNames, namesLoaded, normaliseName, subscribeNames } from "../_utils/names"

interface Named {
  name?: string
  species: string
}

/**
 * Display names for species, abilities, moves and natures. Spanish only when the
 * locale is es and the tables have landed; until then (or when a key is missing)
 * the English/raw name shows, never a blank. A nickname always wins.
 */
export function usePcNames() {
  const es = useLocale() === "es"
  const tp = useTranslations("pokedex")
  const loaded = useSyncExternalStore(subscribeNames, namesLoaded, () => false)

  useEffect(() => {
    if (es) void loadEsNames()
  }, [es])

  return useMemo(() => {
    const on = es && loaded
    const speciesName = (species: string) => (on ? esSpecies(species) : undefined) ?? species
    return {
      /** Bumps when Spanish tables become usable; use as a memo dependency. */
      ready: on,
      speciesName,
      pokemonName: (p: Named) =>
        p.name && normaliseName(p.name) !== normaliseName(p.species) ? p.name : speciesName(p.species),
      ability: (a: string) => (on ? esAbility(a) : undefined) ?? a,
      move: (m: string) => (on ? esMove(m) : undefined) ?? m,
      nature: (n: string) => {
        if (!es || !n) return n
        const key = `nature_${n.toLowerCase()}`
        return tp.has(key) ? tp(key) : n
      },
    }
  }, [es, loaded, tp])
}
