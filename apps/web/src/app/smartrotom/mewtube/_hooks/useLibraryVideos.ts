"use client"

import { useEffect, useMemo, useState } from "react"
import { toRegionState, type RegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import type { Video } from "../types"
import { videoIdOf } from "../_utils/youtube"
import { useVideosByIds } from "./queries"

/**
 * YouTube snapshots for the ids a Biblioteca list holds. A growing list changes
 * the query key, so what was fetched is kept: rows already drawn do not flash
 * back to skeletons when "Cargar más" asks for the next page. `pending(id)` is
 * true while an id is still being fetched; an id that stays missing after a
 * successful answer is a video YouTube no longer returns (removed or private).
 */
export function useLibraryVideos(ids: string[]): {
  get: (id: string) => Video | undefined
  pending: (id: string) => boolean
  /** error and offline only; anything else is ready. */
  failed: Extract<RegionState, { kind: "error" | "offline" }> | null
} {
  const query = useVideosByIds(ids)
  const online = useOnline()
  const [known, setKnown] = useState<Map<string, Video>>(() => new Map())

  useEffect(() => {
    if (!query.data?.length) return
    setKnown((prev) => {
      const next = new Map(prev)
      for (const v of query.data) next.set(videoIdOf(v), v)
      return next
    })
  }, [query.data])

  return useMemo(() => {
    const state = ids.length === 0 ? ({ kind: "ready" } as const) : toRegionState(query, false, online)
    const missing = ids.some((id) => !known.has(id))
    const failed = missing && (state.kind === "error" || state.kind === "offline") ? state : null
    return {
      get: (id: string) => known.get(id),
      pending: (id: string) => !known.has(id) && (query.isFetching || query.isPending) && !failed,
      failed,
    }
  }, [ids, query, online, known])
}
