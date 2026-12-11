"use client"
import { useEffect, useSyncExternalStore } from "react"

// Pages name their own crumbs. The bar only sees URL segments ("localizacion",
// "terralith:shrubland"); the page knows they read «Hábitats» and «Matorral». A page publishes
// segment → label while it is mounted, and takes it back on unmount; the bar falls back to a
// cleaned segment. Keys are DECODED segments, the same string breadcrumbRewrite returns.
const labels = new Map<string, string>()
const listeners = new Set<() => void>()
let version = 0

function emit() {
  version++
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Publish crumb labels for URL segments while the calling component is mounted. Empty labels are skipped. */
export function useCrumbLabels(entries: Record<string, string | undefined>) {
  const key = JSON.stringify(entries)
  useEffect(() => {
    const pairs = Object.entries(JSON.parse(key) as Record<string, string | undefined>).filter(
      (pair): pair is [string, string] => Boolean(pair[0] && pair[1]),
    )
    if (pairs.length === 0) return
    for (const [segment, label] of pairs) labels.set(segment, label)
    emit()
    return () => {
      // Only take back what is still ours: the next page may already have published the same segment.
      for (const [segment, label] of pairs) if (labels.get(segment) === label) labels.delete(segment)
      emit()
    }
  }, [key])
}

/** One segment, one label: the item a detail page shows (a biome, a move, a Pokémon). */
export function useCrumbLabel(segment: string | undefined, label: string | undefined) {
  useCrumbLabels(segment ? { [segment]: label } : {})
}

/** The bar's side: re-renders when a page publishes or withdraws a label. */
export function useCrumbLabelLookup(): (segment: string) => string | undefined {
  useSyncExternalStore(subscribe, () => version, () => 0)
  return (segment) => labels.get(segment)
}

/**
 * Fallback for a segment no page named: drop a namespace ("terralith:shrubland" → "shrubland") and
 * read underscores as spaces. Hyphens stay, so ids like UUIDs are not split into words.
 */
export function cleanSegment(segment: string): string {
  const bare = segment.includes(":") ? segment.slice(segment.lastIndexOf(":") + 1) : segment
  return bare.replace(/[_/]+/g, " ").trim() || segment
}
