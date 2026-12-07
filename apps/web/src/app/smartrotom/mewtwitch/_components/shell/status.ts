"use client"

import { createContext, useContext, useEffect } from "react"

/**
 * The TwitchBar's status line is owned by the shell; each page fills it through
 * this setter (D-16). The setter is stable, so a page updating the line never
 * re-renders the other pages' consumers.
 */
export const TwitchStatusContext = createContext<(text: string | null) => void>(() => {})

/** Sets the bar's status line while the page is mounted; `null` or "" clears it. */
export function useTwitchStatus(text: string | null | undefined) {
  const set = useContext(TwitchStatusContext)
  useEffect(() => {
    set(text || null)
    return () => set(null)
  }, [set, text])
}
