"use client"

import { useMemo, useRef } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { roadNetwork, roadRestrictionErrorCode, type RoadRestrictionEdit, type RoadRestrictionErrorCode, type RoadView } from "@/services/mcef/mcefApi"
import { roadViewToMap, type RoadMap } from "../_utils/viaria/roadAdapter"

/** The network the game reports. `offline` = no MCEF bridge (outside the game): never a demo network. */
type RoadsRead = { kind: "ready"; view: RoadView } | { kind: "offline" }

export const VIARIA_ROADS_KEY = ["gob", "viaria", "roads"] as const

/** What a restriction write answered. `busy` means another write was still in flight: nothing was sent. */
export type RestrictionOutcome = { ok: true } | { ok: false; code: RoadRestrictionErrorCode | "unknown" | "busy" }

/**
 * The real network of Wingull Roads for the Gobierno road views. Reads `ROAD_MAP_GET` through the MCEF bridge and
 * writes revision-checked restriction ops (`ROAD_MAP_APPLY`). A failed read is an error state the screen answers with
 * LoadError and a retry; it never falls back to sample data. A write that finds a stale revision reloads the network.
 */
export function useViariaRoads() {
  const qc = useQueryClient()
  const inFlight = useRef(false)

  const query = useQuery({
    queryKey: VIARIA_ROADS_KEY,
    queryFn: async (): Promise<RoadsRead> => {
      const result = await roadNetwork()
      if (result.data) return { kind: "ready", view: result.data }
      if (result.status === 503) return { kind: "offline" }
      throw new Error(result.error ?? "roads")
    },
    retry: false,
    refetchOnWindowFocus: false,
  })

  const write = useMutation({
    mutationFn: async (edit: RoadRestrictionEdit): Promise<RestrictionOutcome> => {
      const result = await roadNetwork(edit)
      if (result.data) {
        const view = result.data
        qc.setQueryData(VIARIA_ROADS_KEY, (): RoadsRead => ({ kind: "ready", view }))
        return { ok: true }
      }
      const code = roadRestrictionErrorCode(result.error)
      if (code === "stale_revision") void qc.invalidateQueries({ queryKey: VIARIA_ROADS_KEY })
      return { ok: false, code }
    },
  })

  const map: RoadMap | null = useMemo(() => (query.data?.kind === "ready" ? roadViewToMap(query.data.view) : null), [query.data])

  /** A fresh read for the closure sync: the game's own answer, never the cached network, which may be a write behind. */
  const readFresh = async (): Promise<RoadMap | null> => {
    const result = await roadNetwork()
    if (!result.data) return null
    const view = result.data
    qc.setQueryData(VIARIA_ROADS_KEY, (): RoadsRead => ({ kind: "ready", view }))
    return roadViewToMap(view)
  }

  /** One write at a time: a second call while one is in flight is refused and sends nothing. */
  const apply = async (edit: RoadRestrictionEdit): Promise<RestrictionOutcome> => {
    if (inFlight.current) return { ok: false, code: "busy" }
    inFlight.current = true
    try {
      return await write.mutateAsync(edit)
    } catch {
      return { ok: false, code: "unknown" }
    } finally {
      inFlight.current = false
    }
  }

  const status: "loading" | "error" | "offline" | "ready" = query.isPending
    ? "loading"
    : query.isError
      ? "error"
      : query.data?.kind === "offline"
        ? "offline"
        : "ready"

  return {
    status,
    map,
    /** Restriction ops are offered only when the server publishes causes (SL5). */
    supportsRestrictions: map?.causes ?? false,
    busy: write.isPending,
    retry: () => void query.refetch(),
    apply,
    readFresh,
  }
}
