"use client"

import { useCallback, useMemo } from "react"
import { createLocalStore } from "./localStore"

// `${dex}:${form}` — the same key shape the Pokédex status data uses.
const favoritesStore = createLocalStore<string[]>("pk-dex:favorites", [], (raw) =>
  Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [],
)

/**
 * The key a favourite is matched on: exact species AND form. Spawn feeds and biome lists send
 * an empty form for the base form, and casing is not guaranteed across sources, so both sides
 * go through this before comparing. Palette is not part of it: a favourite form matches in any
 * palette (shiny included).
 */
export function favoriteKey(dex: number, form?: string | null): string {
  return `${dex}:${(form || "base").toLowerCase()}`
}

/** Every favourited entry key (`dex:form`), most recent first. Synced across tabs. */
export function useFavorites(): string[] {
  return favoritesStore.use()
}

/** The favourites as a set of normalised keys, for filtering lists by `favoriteKey`. */
export function useFavoriteKeys(): Set<string> {
  const favorites = favoritesStore.use()
  return useMemo(() => new Set(favorites.map((k) => k.toLowerCase())), [favorites])
}

/** Favourite state for one entry, plus a toggle. Local to this browser — there is no API for it. */
export function useFavorite(dex: number, form: string): [boolean, () => void] {
  const key = `${dex}:${form}`
  const isFavorite = favoritesStore.use().includes(key)
  const toggle = useCallback(() => {
    favoritesStore.set((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [key, ...prev]))
  }, [key])
  return [isFavorite, toggle]
}

// The home radar remembers "favourites only" between visits: during a play session it is a
// standing preference, not a one-off search. Nearby Spawns and biome pages take it from the URL.
const radarFavoritesOnly = createLocalStore<boolean>("pk-dex:radar-favorites-only", false, (raw) => raw === true)

export function useRadarFavoritesOnly(): [boolean, (next: boolean) => void] {
  return [radarFavoritesOnly.use(), radarFavoritesOnly.set]
}
