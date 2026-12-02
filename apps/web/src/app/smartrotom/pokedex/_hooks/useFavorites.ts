"use client"

import { useCallback } from "react"
import { createLocalStore } from "./localStore"

// `${dex}:${form}` — the same key shape the Pokédex status data uses.
const favoritesStore = createLocalStore<string[]>("pk-dex:favorites", [], (raw) =>
  Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [],
)

/** Every favourited entry key (`dex:form`), most recent first. Synced across tabs. */
export function useFavorites(): string[] {
  return favoritesStore.use()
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
