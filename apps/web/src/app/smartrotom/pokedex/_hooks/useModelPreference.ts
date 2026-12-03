"use client"

import { useCallback, useSyncExternalStore } from "react"

// "Show the 3D model" is a viewing mode, not per-entry state: every form tab and prev/next link is
// a route change that remounts the hero, so the choice lives outside React, for the tab session.
const KEY = "smartrotom.pokedex.model3d"
const listeners = new Set<() => void>()

function read(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1"
  } catch {
    return false
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** [enabled, setEnabled]. False during SSR and until hydration, so the server always renders the sprite. */
export function useModelPreference(): [boolean, (next: boolean) => void] {
  const enabled = useSyncExternalStore(subscribe, read, () => false)
  const setEnabled = useCallback((next: boolean) => {
    try {
      if (next) sessionStorage.setItem(KEY, "1")
      else sessionStorage.removeItem(KEY)
    } catch {
      // Storage unavailable (private mode): the toggle still works for this entry.
    }
    listeners.forEach((listener) => listener())
  }, [])
  return [enabled, setEnabled]
}
