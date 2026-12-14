"use client"

import { useEffect, useState } from "react"

/** Subscribes to a media query. `false` until mounted, so SSR and first paint agree. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia(query)
    const sync = () => setMatches(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [query])

  return matches
}

export { useReducedMotion } from "../../_hooks/useReducedMotion"
