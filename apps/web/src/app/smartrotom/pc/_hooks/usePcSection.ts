"use client"

import { useCallback } from "react"
import { useSearchParams } from "next/navigation"

export type PcSection = "cajas" | "coleccion" | "comparar" | "dex" | "equipos"

const SECTIONS: readonly PcSection[] = ["coleccion", "comparar", "dex", "equipos"]

function pushParams(edit: (p: URLSearchParams) => void) {
  const url = new URL(window.location.href)
  edit(url.searchParams)
  window.history.pushState(null, "", url)
}

/**
 * The open section lives in the URL (`?s=`), so back/forward and links work. Cajas has
 * no param and an unknown value falls back to it. `go` pushes history without a server
 * round-trip; Next syncs `useSearchParams` with `pushState`. Reading it needs a Suspense
 * boundary above, which the page provides.
 */
export function usePcSection(): { section: PcSection; go: (s: PcSection) => void } {
  const raw = useSearchParams().get("s")
  const section = SECTIONS.find((s) => s === raw) ?? "cajas"

  const go = useCallback((next: PcSection) => {
    pushParams((p) => (next === "cajas" ? p.delete("s") : p.set("s", next)))
  }, [])

  return { section, go }
}

export type DexTrack = "normal" | "shiny"

/** The Living Dex's generation and track, in the URL so the sidebar and the stage share them. */
export function useDexView(): {
  gen: number
  track: DexTrack
  setGen: (g: number) => void
  setTrack: (t: DexTrack) => void
} {
  const params = useSearchParams()
  const g = Number(params.get("g"))
  const gen = Number.isInteger(g) && g >= 1 && g <= 9 ? g : 1
  const track: DexTrack = params.get("t") === "shiny" ? "shiny" : "normal"

  const setGen = useCallback((next: number) => pushParams((p) => p.set("g", String(next))), [])
  const setTrack = useCallback(
    (next: DexTrack) => pushParams((p) => (next === "normal" ? p.delete("t") : p.set("t", next))),
    [],
  )
  return { gen, track, setGen, setTrack }
}

/** The team open in Equipos (0-based, `?team=`), in the URL so the sidebar list and the editor share it. */
export function useTeamView(): { team: number | null; setTeam: (i: number | null) => void } {
  const raw = useSearchParams().get("team")
  const n = raw == null ? NaN : Number(raw)
  const team = Number.isInteger(n) && n >= 0 && n < 20 ? n : null
  const setTeam = useCallback(
    (next: number | null) => pushParams((p) => (next == null ? p.delete("team") : p.set("team", String(next)))),
    [],
  )
  return { team, setTeam }
}
