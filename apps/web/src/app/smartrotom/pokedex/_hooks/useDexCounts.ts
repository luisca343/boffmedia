"use client"

import { useEffect, useSyncExternalStore } from "react"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"

/**
 * Catalogue sizes for the sidebar badges, from one lightweight `/pokemon/counts` call.
 *
 * Loaded once per page session (module-level cache) — the sidebar mounts on every
 * Pokédex route, and the numbers only change when the server's datapack does.
 * A failed read leaves that count `undefined`, so its badge is simply not drawn,
 * and the next mount retries it. Nothing here is ever a placeholder number.
 *
 * Not covered: "Appearances" (spawns) is a live, in-game MCEF read with no catalogue
 * size behind it, so it has no badge.
 */
export type DexCounts = Partial<Record<"pokemon" | "biomes" | "moves" | "abilities", number>>

let counts: DexCounts = {}
let inFlight = false
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

const KEYS = ["pokemon", "biomes", "moves", "abilities"] as const

function loadAll() {
  if (inFlight || KEYS.every((key) => counts[key] !== undefined)) return
  inFlight = true
  PokemonService.getCatalogCounts()
    .then((res) => {
      if (!res?.success || !res.data) return
      const next = { ...counts }
      for (const key of KEYS) {
        const n = res.data[key]
        if (typeof n === "number" && Number.isFinite(n)) next[key] = n
      }
      counts = next
      emit()
    })
    .catch(() => undefined)
    .finally(() => {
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
