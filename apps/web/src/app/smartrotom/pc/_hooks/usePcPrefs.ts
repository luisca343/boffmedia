"use client"

import { useEffect } from "react"
import { PcPrefsService } from "@/services/api/smartrotom/pcPrefsService"
import { usePcUi } from "../_stores/pcUiStore"
import { loadBoxMeta } from "../_utils/boxMeta"
import { decideFirstLoad, toWire, type PrefsSnapshot } from "../_utils/prefsSync"
import { loadSavedViews } from "../_utils/smartViews"
import { loadSettings } from "../_utils/settings"

const DEBOUNCE_MS = 1500

const snapshot = (): PrefsSnapshot => {
  const { boxMeta, savedViews, tileMarks } = usePcUi.getState()
  return { boxMeta, savedViews, tileMarks }
}
const keyOf = () => JSON.stringify(toWire(snapshot()))

/**
 * Keeps box names, wallpapers, saved views and the tile-marks setting on the
 * account. First load reads the server: a row wins; no row uploads the local copy
 * once. After that every change is written back, debounced. localStorage stays as
 * the offline cache. A failed write keeps the local value and retries on the next
 * change, never on a timer.
 */
export function usePcPrefs(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    const ui = usePcUi.getState()
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let lastSent = ""
    let unsubscribe: (() => void) | undefined

    const push = async () => {
      timer = undefined
      const key = keyOf()
      if (key === lastSent) {
        ui.setSyncState("saved")
        return
      }
      ui.setSyncState("saving")
      try {
        await PcPrefsService.putPrefs(toWire(snapshot()))
        lastSent = key
        // A change made while this write was in flight has its own timer pending.
        if (!cancelled) ui.setSyncState(keyOf() === key ? "saved" : "saving")
      } catch {
        if (!cancelled) ui.setSyncState("error")
      }
    }

    const schedule = () => {
      ui.setSyncState("saving")
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => void push(), DEBOUNCE_MS)
    }

    const flush = () => {
      if (!timer) return
      clearTimeout(timer)
      void push()
    }

    void (async () => {
      ui.setSyncState("saving")
      let server
      try {
        server = await PcPrefsService.getPrefs()
      } catch {
        // Without the server's copy a write could clobber it: stay local this visit.
        if (!cancelled) ui.setSyncState("error")
        return
      }
      if (cancelled) return

      const local: PrefsSnapshot = {
        boxMeta: loadBoxMeta(),
        savedViews: loadSavedViews(),
        tileMarks: loadSettings().tileMarks,
      }
      const decision = decideFirstLoad(server, local)
      if (decision === "adopt" && server) {
        ui.applyPrefs(server)
        lastSent = keyOf()
      } else if (decision === "none") {
        lastSent = keyOf()
      } else if (decision === "upload") {
        try {
          await PcPrefsService.putPrefs(toWire(local))
          lastSent = JSON.stringify(toWire(local))
        } catch {
          if (!cancelled) ui.setSyncState("error")
        }
      }
      if (cancelled) return

      unsubscribe = usePcUi.subscribe((s, prev) => {
        if (s.boxMeta === prev.boxMeta && s.savedViews === prev.savedViews && s.tileMarks === prev.tileMarks) return
        schedule()
      })
      // Anything changed while the first load was in flight goes out now.
      if (usePcUi.getState().syncState === "error") return
      if (keyOf() !== lastSent) schedule()
      else ui.setSyncState("saved")
    })()

    window.addEventListener("pagehide", flush)
    return () => {
      cancelled = true
      window.removeEventListener("pagehide", flush)
      unsubscribe?.()
      flush()
    }
  }, [enabled])
}
