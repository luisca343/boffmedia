"use client"

import { useMemo } from "react"
import { usePcUi } from "../_stores/pcUiStore"
import { hasCaptureTimes, isNuevo } from "../_utils/nuevo"
import { useMons } from "./queries"

/**
 * What is new since the last visit. `enabled` is false when the mod sends no capture
 * time, so callers draw nothing. A Pokémon the player has opened in this session no
 * longer counts. The baseline and its advance live in `usePcPrefs`.
 */
export function useNuevo() {
  const { mons } = useMons()
  const lastVisit = usePcUi((s) => s.lastVisit)
  const seen = usePcUi((s) => s.nuevoSeen)
  return useMemo(() => {
    const enabled = hasCaptureTimes(mons)
    const keys = enabled
      ? mons.filter((m) => isNuevo(m.pokemon.capturedAt, lastVisit) && !seen.has(m.key)).map((m) => m.key)
      : []
    return { enabled, count: keys.length, keys: new Set(keys) }
  }, [mons, lastVisit, seen])
}
