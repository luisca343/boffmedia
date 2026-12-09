"use client"

import { useEffect, useState } from "react"

/**
 * The OS "reduce motion" preference. CSS animations honour it through `motion-reduce:`, but
 * the map's camera flights are JS and have to ask. `false` until mounted, so SSR and first
 * paint agree.
 */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReduce(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  return reduce
}
