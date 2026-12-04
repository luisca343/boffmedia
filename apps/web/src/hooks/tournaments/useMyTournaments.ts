"use client"

import { useCallback, useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import {
  TournamentsService,
  type MyTournamentApi,
} from "@/services/api/boffmedia/tournamentsService"

/** Tournaments the signed-in user has entered (profile panel). */
export function useMyTournaments() {
  const { status } = useSession()
  const [tournaments, setTournaments] = useState<MyTournamentApi[]>([])
  const [isLoading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const refetch = useCallback(async () => {
    if (status !== "authenticated") return
    setLoading(true)
    setError(false)
    try {
      const r = await TournamentsService.mine()
      if (r.success && r.data) setTournaments(r.data)
      else if (!r.success) setError(true)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => {
    if (status === "authenticated") refetch()
    else if (status === "unauthenticated") setLoading(false)
  }, [status, refetch])

  return { tournaments, isLoading, error, refetch }
}
