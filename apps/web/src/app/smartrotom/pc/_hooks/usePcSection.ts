"use client"

import { useCallback } from "react"
import { useSearchParams } from "next/navigation"

export type PcSection = "cajas" | "coleccion" | "comparar"

const SECTIONS: readonly PcSection[] = ["coleccion", "comparar"]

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
    const url = new URL(window.location.href)
    if (next === "cajas") url.searchParams.delete("s")
    else url.searchParams.set("s", next)
    window.history.pushState(null, "", url)
  }, [])

  return { section, go }
}
