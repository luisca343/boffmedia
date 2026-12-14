"use client"

import { useCallback, useEffect, useMemo } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import type { Pane } from "../_types"
import { PANE_PARAM, parsePane, samePane, serializePane } from "../_utils/paneParam"
import { usePaneStore, type Overlay } from "../_stores/paneStore"

/**
 * The reading pane: the URL pane (`?p=`, a thread or a profile) plus the overlays on top
 * of it (composer, Pantalla, profile editor — state with no URL).
 *
 * The URL pane is written with `history.pushState` (shallow, no server round trip; Next
 * keeps `useSearchParams` in step with it — the PC section param works the same way), so
 * the browser's back button and the in-game window's history both walk through panes.
 * Each push is stamped `{ rkDepth }` so Volver can tell "an entry this app made" (go
 * back) from "the reader arrived on a deep link" (just drop `p`; going back would leave
 * Rooker). Reading `useSearchParams` needs a Suspense boundary above, which the layout
 * provides.
 */
function writePane(pane: Pane | null, mode: "push" | "replace", depth = 0) {
  const url = new URL(window.location.href)
  if (pane) url.searchParams.set(PANE_PARAM, serializePane(pane))
  else url.searchParams.delete(PANE_PARAM)
  if (mode === "push") window.history.pushState({ rkDepth: depth }, "", url)
  else window.history.replaceState(null, "", url)
}

export function usePane() {
  const params = useSearchParams()
  const raw = params.get(PANE_PARAM)
  const pane = useMemo(() => parsePane(raw), [raw])
  const overlay = usePaneStore((s) => s.overlay)
  const depth = usePaneStore((s) => s.depth)

  const open = useCallback((next: Pane) => {
    const s = usePaneStore.getState()
    if (s.overlay) s.closeOverlay()
    const current = parsePane(new URL(window.location.href).searchParams.get(PANE_PARAM))
    if (samePane(current, next)) return
    writePane(next, "push", s.depth + 1)
    s.setDepth(s.depth + 1)
  }, [])

  const openOverlay = useCallback((o: Overlay) => usePaneStore.getState().openOverlay(o), [])
  const closeOverlay = useCallback(() => usePaneStore.getState().closeOverlay(), [])

  /** Volver: an overlay closes first; else step back through the panes this app opened; else drop `p`. */
  const back = useCallback(() => {
    const s = usePaneStore.getState()
    if (s.overlay) return s.closeOverlay()
    if (s.depth > 0) return window.history.back()
    writePane(null, "replace")
  }, [])

  /** Cerrar: an overlay closes; else the pane goes away entirely. */
  const close = useCallback(() => {
    const s = usePaneStore.getState()
    if (s.overlay) return s.closeOverlay()
    s.setDepth(0)
    writePane(null, "replace")
  }, [])

  const canBack = overlay ? pane !== null : depth > 0

  return { pane, overlay, canBack, open, back, close, openOverlay, closeOverlay }
}

/**
 * Mounted once, by the shell: keeps `depth` honest when the history moves without us
 * (browser back/forward, a reload on a stamped entry, a column change).
 */
export function usePaneHistory() {
  const pathname = usePathname()

  useEffect(() => {
    const read = () => {
      const d = (window.history.state as { rkDepth?: unknown } | null)?.rkDepth
      usePaneStore.getState().setDepth(typeof d === "number" ? d : 0)
    }
    read()
    window.addEventListener("popstate", read)
    return () => window.removeEventListener("popstate", read)
  }, [])

  // A new column is a new start: Link navigation carries no stamp.
  useEffect(() => {
    const d = (window.history.state as { rkDepth?: unknown } | null)?.rkDepth
    usePaneStore.getState().setDepth(typeof d === "number" ? d : 0)
  }, [pathname])
}
