"use client"

import { createLocalStore } from "./localStore"
import { DEFAULT_GOALS, MAX_GOALS, isGoalId } from "../_utils/goalPresets"
import { TERAS_GENERATION } from "../_utils/generation"

const defaultSelection: { ids: string[] } = { ids: [...DEFAULT_GOALS] }

const goalsStore = createLocalStore("pk-dex:goals", defaultSelection, (raw) => {
  // The old array format used gen-10 for Teras. New saves can use gen-10 for an official generation.
  let ids: unknown
  if (Array.isArray(raw)) {
    ids = raw.map((id) => id === "gen-10" ? `gen-${TERAS_GENERATION}` : id)
  } else if (raw && typeof raw === "object" && "ids" in raw) {
    ids = raw.ids
  }
  if (!Array.isArray(ids)) return defaultSelection

  return { ids: [...new Set(ids.filter(isGoalId))].slice(0, MAX_GOALS) }
})

/** The selected goal ids (per browser) and a setter. */
export function useGoals(): [string[], (next: string[]) => void] {
  const { ids } = goalsStore.use()
  return [ids, (next) => goalsStore.set({ ids: next.slice(0, MAX_GOALS) })]
}
