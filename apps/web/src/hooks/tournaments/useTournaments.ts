"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  TournamentsService,
  type TournamentFilters,
  type TournamentSummaryApi,
} from "@/services/api/boffmedia/tournamentsService"

/** Tournament list. Filters are stringified into the effect key to avoid loops. */
export function useTournaments(filters?: TournamentFilters) {
  const [tournaments, setTournaments] = useState<TournamentSummaryApi[]>([])
  const [isLoading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const key = JSON.stringify(filters ?? {})

  const revision = useRef(0)
  const refetch = useCallback(async () => {
    const current = ++revision.current
    setLoading(true)
    setError(null)
    try {
      // Public, event and admin screens filter locally. Fetch the complete
      // list unless the caller explicitly requested just one page.
      const limit = filters?.limit ?? 100
      const rows = new Map<number, TournamentSummaryApi>()
      for (let offset = filters?.offset ?? 0; ; offset += limit) {
        const res = await TournamentsService.list({ ...filters, offset, limit })
        if (revision.current !== current) return
        if (!res.success) throw new Error(res.userMessage ?? res.error ?? "error")
        const batch = res.data ?? []
        const before = rows.size
        for (const row of batch) rows.set(row.id, row)
        if (filters?.limit != null || batch.length < limit || rows.size === before) break
      }
      setTournaments([...rows.values()])
    } catch (e) {
      if (current === revision.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (current === revision.current) setLoading(false)
    }
    // filters is captured via the stringified key
  }, [key])

  useEffect(() => {
    void refetch()
    return () => { revision.current++ }
  }, [refetch])

  return { tournaments, isLoading, error, refetch }
}
