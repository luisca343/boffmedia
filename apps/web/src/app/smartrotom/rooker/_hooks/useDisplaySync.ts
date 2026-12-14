"use client"

import { useEffect, useRef } from "react"
import { RookerService } from "@/services/api/smartrotom/rookerService"
import { useMe, useRookerUuid } from "./queries"
import { useDisplayStore } from "../_stores/displayStore"
import { DISPLAY_KEY, parseDisplay, type RookerDisplay } from "../_utils/display"

/** How long a burst of changes in Pantalla settles before one PATCH goes out. */
const SAVE_DELAY_MS = 800

const keyOf = (d: RookerDisplay) => `${d.style}|${d.ink}|${d.density}|${d.reactions}`

/**
 * Pantalla on the account: the four preferences follow a signed-in player across the game
 * window, the desktop app and the phone. localStorage stays the first paint (the store
 * hydrates from it before the profile arrives) and is the whole story for a guest.
 *
 * Once the player's own profile is known, ONE reconcile runs per sign-in:
 *   - the account already has preferences: they win, are painted and mirrored into localStorage;
 *   - it has none and this device holds a v2 value: that value is saved to the account once
 *     (the old v1 key is only ever read, never written or deleted, and is not migrated here);
 *   - neither: nothing to store.
 * After that, every change is saved to the account after a short debounce. A failed save
 * keeps the local value on screen and is simply retried on the next change; nothing is shown,
 * because the preference already took effect on this device.
 */
export function useDisplaySync(inGame: boolean) {
  const uuid = useRookerUuid()
  const { data: me } = useMe()
  const style = useDisplayStore((s) => s.style)
  const ink = useDisplayStore((s) => s.ink)
  const density = useDisplayStore((s) => s.density)
  const reactions = useDisplayStore((s) => s.reactions)

  // The value the account is known to hold, and which sign-in the reconcile already ran for.
  const known = useRef<string | null>(null)
  const reconciled = useRef<string | null>(null)

  useEffect(() => {
    if (!uuid) {
      reconciled.current = null
      known.current = null
      return
    }
    if (!me || reconciled.current === uuid) return
    reconciled.current = uuid

    if (me.displayPrefs) {
      const server = parseDisplay(JSON.stringify(me.displayPrefs), inGame)
      if (server) {
        known.current = keyOf(server)
        useDisplayStore.getState().applyServer(server, inGame)
      }
      return
    }

    let local: RookerDisplay | null = null
    try {
      local = parseDisplay(localStorage.getItem(DISPLAY_KEY), inGame)
    } catch {
      // Blocked storage: nothing to migrate.
    }
    if (!local) return
    known.current = keyOf(local)
    RookerService.saveDisplayPrefs(local).catch(() => {
      // Keep the local value; the next change saves again.
      known.current = null
    })
  }, [uuid, me, inGame])

  useEffect(() => {
    if (!uuid || reconciled.current !== uuid) return
    const now: RookerDisplay = { style, ink, density, reactions }
    const key = keyOf(now)
    if (key === known.current) return
    const timer = setTimeout(() => {
      RookerService.saveDisplayPrefs(now).then(
        () => {
          known.current = key
        },
        () => {
          // Keep the local value; the next change saves again.
        },
      )
    }, SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [uuid, style, ink, density, reactions])
}
