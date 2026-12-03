"use client"

import { useEffect, useState } from "react"
import type { Accent } from "../_utils/typeAccent"

// The accent painted last, kept across remounts: whether the router keeps the entry
// tree or rebuilds it, the new entry starts from the previous colour and the
// registered custom properties transition from there.
let lastAccent: Accent | null = null

/**
 * The accent to paint this frame. Starts at the previously shown accent (client-side
 * navigation only — a hard load has none, so SSR and hydration agree) and moves to
 * `target` on the next frame, which is what gives the CSS transition a start value.
 */
export function useTypeAccent(target: Accent): Accent {
  const [shown, setShown] = useState<Accent>(() => (typeof window !== "undefined" && lastAccent) || target)
  const { primary, secondary } = target

  useEffect(() => {
    lastAccent = { primary, secondary }
    const frame = window.requestAnimationFrame(() =>
      setShown((prev) => (prev.primary === primary && prev.secondary === secondary ? prev : { primary, secondary })),
    )
    return () => window.cancelAnimationFrame(frame)
  }, [primary, secondary])

  return shown
}
