"use client"

import { useQuery } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { useCallback, useMemo } from "react"
import { orThrow } from "@/services/http/core"
import { rotomGET } from "@/services/http/rotom-client"
import { arcadeKeys, useArcadeUuid } from "../../_hooks/queries"
import { dailyTarget, practiceTarget, sortPool } from "../_utils/game"

export interface WordlePokemon {
  name: string
  /** The translated display name, filled in by `useGetWordlePokemon`. */
  transName?: string
  gen: number
  type1: string
  type2: string
  weight: number
  height: number
}

/** The 18 types, in the order the type panel lists them. */
export const ALL_TYPES = [
  "normal",
  "fire",
  "water",
  "electric",
  "grass",
  "ice",
  "fighting",
  "poison",
  "ground",
  "flying",
  "psychic",
  "bug",
  "rock",
  "ghost",
  "dragon",
  "dark",
  "steel",
  "fairy",
] as const

type PokedexT = (key: string) => string

/** "ho-oh_base" → the translated name; a form shows in brackets. Keys live in `pokedex`. */
export function pokemonLabel(t: PokedexT, raw: string | undefined): string {
  if (!raw) return ""
  let [pokemonName, formName] = raw.split("_")
  if (pokemonName === "ho-oh") pokemonName = "ho_oh"
  if (pokemonName === "porygon-z") pokemonName = "porygon_z"

  const translated = t(`pixelmon_${pokemonName}`)
  if (!formName || formName === "base") return translated
  return `${translated} (${t(`form_${formName}`)})`
}

/**
 * Squirdle's pool: every creature the wordle endpoint knows, sorted by name so the daily
 * pick does not depend on the order the server answers in. The hidden creature is drawn
 * client-side: the endpoint serves the pool, never the answer. It needs the player's uuid
 * (signed out = no request).
 */
export function useGetWordlePokemon(day: string | null) {
  const t = useTranslations("pokedex")
  const uuid = useArcadeUuid()

  const query = useQuery({
    queryKey: arcadeKeys.wordle(uuid ?? ""),
    queryFn: async () => {
      const list = await orThrow(rotomGET<WordlePokemon[]>("/pokemon/wordle"))
      if (!Array.isArray(list)) throw new Error("wordle list missing")
      return list
    },
    enabled: Boolean(uuid),
    staleTime: 30 * 60_000,
  })

  const pool = useMemo<WordlePokemon[]>(
    () =>
      sortPool(query.data ?? []).map((p) => ({
        ...p,
        transName: pokemonLabel(t as unknown as PokedexT, p.name),
      })),
    [query.data, t],
  )

  /** Today's creature: the same for every player until 06:00 Madrid. */
  const daily = useMemo(() => (day ? dailyTarget(pool, day) : null), [pool, day])

  /** A random creature that is not `currentName`, for a Práctica round. */
  const pickPractice = useCallback(
    (currentName: string | null) => practiceTarget(pool, currentName, Math.random),
    [pool],
  )

  return {
    pool,
    allTypes: ALL_TYPES as unknown as string[],
    dailyTarget: daily,
    pickPractice,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  }
}
