"use client"

import { useEffect, useState } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"

/** `on` = animate, `off` = a still book. `null` (not chosen) follows the system setting. */
export type Motion = "on" | "off"

interface PassportState {
  /**
   * The reader's explicit motion choice, or `null` to follow the operating system. The ONLY
   * persisted preference: the open page, the lamp and everything else are per-visit state.
   */
  motion: Motion | null
  setMotion: (motion: Motion | null) => void
}

/**
 * v1 persisted `{ inspect, ornament, motion, page, motionChosen }`. v2 keeps one field:
 * an explicit old choice survives (`motionChosen` true -> its `motion`), everything else —
 * including a remembered page and the old default "on" that was never a choice — is dropped.
 */
function migrate(persisted: unknown, version: number): PassportState {
  const old = (persisted ?? {}) as { motion?: unknown; motionChosen?: unknown }
  const keep =
    version < 2 && old.motionChosen === true && (old.motion === "on" || old.motion === "off")
      ? (old.motion as Motion)
      : version >= 2 && (old.motion === "on" || old.motion === "off")
        ? (old.motion as Motion)
        : null
  return { motion: keep } as PassportState
}

export const usePassportStore = create<PassportState>()(
  persist(
    (set) => ({
      motion: null,
      setMotion: (motion) => set({ motion }),
    }),
    {
      name: "pasaporte-prefs",
      version: 2,
      migrate: (persisted, version) => migrate(persisted, version),
      partialize: (state) => ({ motion: state.motion }) as PassportState,
    },
  ),
)

const REDUCE = "(prefers-reduced-motion: reduce)"

/** The system's reduced-motion setting, live. `false` on the server and until mounted. */
function useSystemReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
    const query = window.matchMedia(REDUCE)
    const sync = () => setReduced(query.matches)
    sync()
    query.addEventListener("change", sync)
    return () => query.removeEventListener("change", sync)
  }, [])
  return reduced
}

/**
 * Should the book hold still? The reader's stored choice wins; with none, the system setting
 * decides. Drives `data-motion` on the scope root and the page-turn layer.
 */
export function useReducedMotion(): boolean {
  const stored = usePassportStore((s) => s.motion)
  const system = useSystemReducedMotion()
  return stored === null ? system : stored === "off"
}
