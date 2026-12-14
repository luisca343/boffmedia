"use client"

import { create } from "zustand"
import {
  DISPLAY_DEFAULTS,
  DISPLAY_KEY,
  DISPLAY_KEY_V1,
  defaultDisplay,
  parseDisplay,
  resolveStoredDisplay,
  type RookerDensity,
  type RookerDisplay,
  type RookerInk,
  type RookerReactions,
  type RookerStyle,
} from "../_utils/display"

interface DisplayState extends RookerDisplay {
  /** Choosing a style also resets the ink to that style's default, as the design does. */
  setStyle: (v: RookerStyle) => void
  setInk: (v: RookerInk) => void
  setDensity: (v: RookerDensity) => void
  setReactions: (v: RookerReactions) => void
  /**
   * The account's Pantalla wins (signed in): paint it and mirror it into localStorage so the
   * next load, a reload inside the game window and the guest path all read the same value.
   * Anything unreadable is ignored, never thrown.
   */
  applyServer: (prefs: RookerDisplay, inGame?: boolean) => void
}

function persist(state: RookerDisplay) {
  try {
    localStorage.setItem(DISPLAY_KEY, JSON.stringify(state))
  } catch {
    // A blocked or full localStorage must not take the timeline down with it.
  }
}

const pick = (s: DisplayState): RookerDisplay => ({
  style: s.style,
  ink: s.ink,
  density: s.density,
  reactions: s.reactions,
})

export const useDisplayStore = create<DisplayState>((set, get) => {
  const write = (patch: Partial<RookerDisplay>) => {
    set(patch as DisplayState)
    persist(pick(get()))
  }
  return {
    ...DISPLAY_DEFAULTS.plumaje,
    setStyle: (style) => write({ style, ink: DISPLAY_DEFAULTS[style].ink }),
    setInk: (ink) => write({ ink }),
    setDensity: (density) => write({ density }),
    setReactions: (reactions) => write({ reactions }),
    applyServer: (prefs, inGame = false) => {
      const clean = parseDisplay(JSON.stringify(prefs), inGame)
      if (clean) write(clean)
    },
  }
})

/**
 * Preferences live in localStorage, which does not exist during SSR — reading them in
 * the store initialiser would hydrate-mismatch. The layout calls this on mount and again
 * once the Minecraft window is detected. v2 wins; else the old key is mapped (never
 * written back, see `resolveStoredDisplay`); else the defaults, compact in game.
 */
export function hydrateDisplay(inGame: boolean) {
  try {
    useDisplayStore.setState(resolveStoredDisplay(localStorage.getItem(DISPLAY_KEY), localStorage.getItem(DISPLAY_KEY_V1), inGame))
  } catch {
    // Blocked storage: keep what the store already holds, but still honour the game default.
    useDisplayStore.setState(defaultDisplay(inGame))
  }
}
