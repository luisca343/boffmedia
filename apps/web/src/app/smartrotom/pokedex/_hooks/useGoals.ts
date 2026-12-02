"use client"

import { createLocalStore } from "./localStore"
import { DEFAULT_GOALS, MAX_GOALS, isGoalId } from "../_utils/goalPresets"

// Ordered goal preset ids, at most MAX_GOALS. Ids the catalogue cannot compute
// are skipped at render time, not dropped here, so a datapack change never
// silently rewrites someone's selection.
const goalsStore = createLocalStore<string[]>("pk-dex:goals", [...DEFAULT_GOALS], (raw) =>
  Array.isArray(raw) ? [...new Set(raw.filter(isGoalId))].slice(0, MAX_GOALS) : [...DEFAULT_GOALS],
)

/** The selected goal ids (per browser) and a setter. */
export function useGoals(): [string[], (next: string[]) => void] {
  const goals = goalsStore.use()
  return [goals, (next) => goalsStore.set(next.slice(0, MAX_GOALS))]
}
