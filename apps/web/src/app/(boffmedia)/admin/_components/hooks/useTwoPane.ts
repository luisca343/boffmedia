"use client"

import { useSyncExternalStore } from "react"

/** The width at which a list and its record fit side by side, as in Packs. */
const TWO_PANE = "(min-width: 1361px)"

/**
 * True when the list and the record are both on screen. Read in JS because the
 * frame's title, not only its layout, changes when a record takes the screen.
 */
export function useTwoPane(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(TWO_PANE)
      query.addEventListener("change", notify)
      return () => query.removeEventListener("change", notify)
    },
    () => window.matchMedia(TWO_PANE).matches,
    () => true,
  )
}
