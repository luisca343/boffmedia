"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

export type ScanlineIntensity = "off" | "subtle" | "strong"

export interface ArcadePrefs {
  /** Ajustes > Efectos del rodillo: gates the loot reel's sound. */
  sound: boolean
  /** Ajustes > Movimiento: writes `data-motion` on the `.ar-app` root, which kills every animation and transition. */
  motion: boolean
  /** Ajustes > Luces (Apagadas / Suaves / Intensas): the key kept from the CRT era, written as `data-lights`. */
  scanlines: ScanlineIntensity
}

const DEFAULTS: ArcadePrefs = { sound: true, motion: true, scanlines: "subtle" }

const STORAGE_KEY = "smartrotom.arcade.prefs"

interface PrefsContext extends ArcadePrefs {
  setPref: <K extends keyof ArcadePrefs>(key: K, value: ArcadePrefs[K]) => void
}

const Ctx = createContext<PrefsContext>({ ...DEFAULTS, setPref: () => {} })

/**
 * Cabinet preferences: local to this browser, never on the server (there is no
 * arcade-settings endpoint, and these are display choices, not player state).
 * `useRotomMode` is deliberately not consulted: the arcade is dark-only and
 * ships a single mode, so it ignores the platform light/dark axis entirely.
 * The storage key and its values are unchanged from the neon cycle.
 */
export function ArcadePrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<ArcadePrefs>(DEFAULTS)

  // localStorage is read after mount so the server and first client render agree.
  // With nothing stored, Movimiento starts off when the system asks for reduced motion;
  // that default is never written, so a later change of the system setting still counts.
  useEffect(() => {
    let stored = false
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        stored = true
        setPrefs({ ...DEFAULTS, ...(JSON.parse(raw) as Partial<ArcadePrefs>) })
      }
    } catch {
      // A corrupt or blocked store just means defaults, never a crash.
    }
    if (!stored && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPrefs((prev) => ({ ...prev, motion: false }))
    }
  }, [])

  const setPref = useCallback<PrefsContext["setPref"]>((key, value) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value }
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore: a full or blocked store must not break the toggle.
      }
      return next
    })
  }, [])

  const value = useMemo(() => ({ ...prefs, setPref }), [prefs, setPref])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useArcadePrefs = () => useContext(Ctx)
