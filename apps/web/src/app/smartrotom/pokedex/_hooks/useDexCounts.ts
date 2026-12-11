"use client"

import { useEffect, useSyncExternalStore } from "react"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { isVisibleBiome } from "@/utils/pokemonTranslations"

/**
 * Catalogue sizes for the sidebar badges, from one lightweight `/pokemon/counts` call.
 *
 * Loaded once per page session (module-level cache) — the sidebar mounts on every
 * Pokédex route, and the numbers only change when the server's datapack does.
 * A failed read leaves that count `undefined`, so its badge is simply not drawn,
 * and the next mount retries it. Nothing here is ever a placeholder number.
 *
 * Biomes are the exception: `/counts` sizes every biome key in the packs, including mods and
 * dimensions this server hides, so the badge said 221 on a page that lists 109. The badge
 * counts the biome list through the same `isVisibleBiome` filter the page uses instead.
 *
 * Not covered: "Appearances" (spawns) is a live, in-game MCEF read with no catalogue
 * size behind it, so it has no badge.
 */
export type DexCounts = Partial<Record<"pokemon" | "biomes" | "moves" | "abilities", number>>

let counts: DexCounts = {}
let biomeIds: ReadonlySet<string> | null = null
let inFlight = false
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

const KEYS = ["pokemon", "biomes", "moves", "abilities"] as const

function loadAll() {
  if (inFlight || KEYS.every((key) => counts[key] !== undefined)) return
  inFlight = true
  const catalogue = PokemonService.getCatalogCounts().then((res) => {
    if (!res?.success || !res.data) return
    const next = { ...counts }
    for (const key of KEYS) {
      if (key === "biomes") continue
      const n = res.data[key]
      if (typeof n === "number" && Number.isFinite(n)) next[key] = n
    }
    counts = next
    emit()
  })
  const biomes = PokemonService.getBiomes().then((res) => {
    if (!res?.success || !Array.isArray(res.data)) return
    const visible = res.data.filter((b) => isVisibleBiome(b.name))
    biomeIds = new Set(visible.map((b) => b.name))
    counts = { ...counts, biomes: visible.length }
    emit()
  })
  Promise.allSettled([catalogue, biomes]).finally(() => {
    inFlight = false
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const EMPTY: DexCounts = {}

export function useDexCounts(): DexCounts {
  useEffect(loadAll, [])
  return useSyncExternalStore(subscribe, () => counts, () => EMPTY)
}

/**
 * The ids of the biomes that have a Hábitats page (the same visible list the index draws), from the
 * same one read as the counts; null until it lands or when it failed. Used to link the player's biome
 * only when its page exists.
 */
export function useBiomePages(enabled = true): ReadonlySet<string> | null {
  useEffect(() => {
    if (enabled) loadAll()
  }, [enabled])
  return useSyncExternalStore(subscribe, () => biomeIds, () => null)
}
