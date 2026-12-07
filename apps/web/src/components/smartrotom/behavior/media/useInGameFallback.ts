"use client"

import { useEffect, useState } from "react"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"

/** How long the player gets to report ready before the fallback shows. */
export const IN_GAME_FALLBACK_MS = 10_000

/**
 * True when running inside the Minecraft webview and the player either failed
 * or is still not ready 10 s after mount (plan D-14). The caller then shows
 * the thumbnail, title and a link to open the item outside the game.
 */
export function useInGameFallback(ready: boolean, failed: boolean): boolean {
  const inMinecraft = useIsMinecraft()
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    if (!inMinecraft || ready || failed) return
    const t = setTimeout(() => setTimedOut(true), IN_GAME_FALLBACK_MS)
    return () => clearTimeout(t)
  }, [inMinecraft, ready, failed])

  if (!inMinecraft) return false
  return failed || (timedOut && !ready)
}
