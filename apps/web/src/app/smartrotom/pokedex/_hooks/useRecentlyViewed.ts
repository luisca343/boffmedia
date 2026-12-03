"use client"

import { createLocalStore } from "./localStore"

export type RecentEntry = {
  dex: number
  form: string
  /** Raw species name — translated at render time, so a locale switch still applies. */
  name: string
  spriteUrl?: string
}

const MAX_RECENT = 8

function isRecentEntry(value: unknown): value is RecentEntry {
  if (!value || typeof value !== "object") return false
  const v = value as Record<string, unknown>
  return typeof v.dex === "number" && typeof v.form === "string" && typeof v.name === "string" &&
    (v.spriteUrl === undefined || typeof v.spriteUrl === "string")
}

const recentStore = createLocalStore<RecentEntry[]>("pk-dex:recent", [], (raw) =>
  Array.isArray(raw) ? raw.filter(isRecentEntry).slice(0, MAX_RECENT) : [],
)

export function useRecentlyViewed(): RecentEntry[] {
  return recentStore.use()
}

/** Moves the entry to the front of the list (deduplicated by dex + form). */
export function recordRecentlyViewed(entry: RecentEntry) {
  recentStore.set((prev) => {
    if (prev[0]?.dex === entry.dex && prev[0]?.form === entry.form && prev[0]?.spriteUrl === entry.spriteUrl) return prev
    const rest = prev.filter((e) => !(e.dex === entry.dex && e.form === entry.form))
    return [entry, ...rest].slice(0, MAX_RECENT)
  })
}

/** Entry route for a recent item: the base form keeps the short URL. */
export function recentHref({ dex, form }: Pick<RecentEntry, "dex" | "form">): string {
  return form && form !== "base"
    ? `/smartrotom/pokedex/entrada/${dex}/${encodeURIComponent(form)}`
    : `/smartrotom/pokedex/entrada/${dex}`
}
