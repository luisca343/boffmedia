"use client"

import { useMemo } from "react"
import { usePokedexData } from "@/hooks/usePokedexData"
import type { Pokemon } from "@/types/Pokemon"
import { ALL_TYPES } from "../_utils/typeColors"
import { formTypes, useCatalogue } from "./useCatalogue"

export type GenStat = {
  gen: number
  total: number
  caught: number
  seen: number
  /** Collectible forms (battle-only forms excluded), caught / seen. */
  forms: { total: number; caught: number; seen: number }
}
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
  /** Every collectible form across the dex: the living dex counts these. */
  forms: { total: number; caught: number; seen: number }
  /** Normalised `dex:form` keys the player has caught / seen. Use with `formKey`. */
  caughtForms: Set<string>
  seenForms: Set<string>
  /** Species that can be registered at all (the catalogue minus `undexable`). */
  dexable: Pokemon[]
}

const tagsOf = (p: Pokemon) => (p.forms?.[0]?.tags ?? []) as string[]
const BASE_ALIASES = new Set(["", "base", "none", "normal", "default"])

/** A form's name as the dex stores it: the base form is always `base` (the API normalises the same way). */
export const formName = (name: string | null | undefined) => {
  const n = (name ?? "").trim().toLowerCase()
  return BASE_ALIASES.has(n) ? "base" : n
}

/**
 * The forms a living dex counts for a species: every form except the battle-only ones (Mega,
 * Gigantamax, Primal, Zen…), which the datapack tags `temp`. Never empty for a species with forms.
 */
export function collectibleForms(p: Pokemon): string[] {
  const forms = p.forms ?? []
  const kept = forms.filter((f) => !((f.tags ?? []) as string[]).includes("temp")).map((f) => formName(f.name))
  return kept.length ? [...new Set(kept)] : forms.length ? [formName(forms[0].name)] : ["base"]
}

/**
 * Whether a form is registered. Species without a form named `base` (Unown `a`, Giratina
 * `altered`, Burmy `plant`…) can still hold an older `dex:base` registration: it counts as their
 * first form.
 */
export function hasForm(keys: ReadonlySet<string>, p: Pokemon, form: string): boolean {
  if (keys.has(`${p.dex}:${form}`)) return true
  return form !== "base" && form === collectibleForms(p)[0] && keys.has(`${p.dex}:base`)
}

/** A species entry can open any registered form, including temporary forms. */
export function preferredRegisteredForm(
  p: Pokemon,
  caughtForms: ReadonlySet<string> | undefined,
  seenForms: ReadonlySet<string> | undefined,
): string {
  const firstMatch = (keys: ReadonlySet<string> | undefined) =>
    keys && p.forms?.find(({ name }) => hasForm(keys, p, formName(name)))
  const form = firstMatch(caughtForms) ?? firstMatch(seenForms)
  return form?.name || "base"
}

const normKey = (key: string) => {
  const i = key.indexOf(":")
  return i < 0 ? `${key}:base` : `${key.slice(0, i)}:${formName(key.slice(i + 1))}`
}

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
    const caughtForms = new Set((pokedexData.caughtPokemon ?? []).map(normKey))
    const seenForms = new Set((pokedexData.seenPokemon ?? []).map(normKey))
    caughtForms.forEach((key) => seenForms.add(key))
    const forms = { total: 0, caught: 0, seen: 0 }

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

      const own = { total: 0, caught: 0, seen: 0 }
      for (const form of collectibleForms(p)) {
        own.total++
        if (hasForm(caughtForms, p, form)) own.caught++
        if (hasForm(seenForms, p, form)) own.seen++
      }
      forms.total += own.total
      forms.caught += own.caught
      forms.seen += own.seen

      const gen = Number(p.generation) || 0
      if (gen > 0) {
        const g = gens.get(gen) ?? { gen, total: 0, caught: 0, seen: 0, forms: { total: 0, caught: 0, seen: 0 } }
        g.total++
        if (isCaught) g.caught++
        if (isSeen) g.seen++
        g.forms.total += own.total
        g.forms.caught += own.caught
        g.forms.seen += own.seen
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
      forms,
      caughtForms,
      seenForms,
      dexable,
    }
  }, [catalogue, pokedexData])

  return { breakdown, catalogueReady: catalogue.length > 0 }
}
