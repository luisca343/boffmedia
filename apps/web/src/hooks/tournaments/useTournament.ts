"use client"

import { useVisiblePoll } from "@/hooks/useVisiblePoll"
import { useRotomRequest } from "@/hooks/useRotomRequest"
import { TournamentsService } from "@/services/api/boffmedia/tournamentsService"

/**
 * Single tournament detail (meta + participants + format view) by slug. While the
 * tournament is live it polls every 20s so spectators see results land without a
 * manual refresh.
 */
export function useTournament(slug: string) {
  const { data, error, statusCode, isLoading, refetch, setData } = useRotomRequest(
    TournamentsService.get,
    slug,
  )

  const watching = data?.status === "live" || data?.status === "registration"
  useVisiblePoll(refetch, 20000, watching)

  return {
    tournament: data,
    error,
    /** 404 from the API: the slug does not exist (or is hidden) — not a failed fetch. */
    notFound: statusCode === 404,
    isLoading,
    refetch,
    setTournament: setData,
  }
}
