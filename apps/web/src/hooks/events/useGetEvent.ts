"use client"

import { useQuery } from "@tanstack/react-query"
import { orThrow } from "@/services/boffAPI"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import { queryErrorText } from "@/lib/query/errorText"
import { ApiError } from "@/services/http/core"
import { eventKeys } from "./keys"

export function useGetEvent(id: number) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: () => orThrow(EventsService.getEvent(id)),
    enabled: Number.isFinite(id) && id > 0,
  })

  return {
    event: data,
    error: queryErrorText(error),
    /** The API answered 404 (missing or private) — a real «not found», not a failed fetch. */
    notFound: error instanceof ApiError && error.statusCode === 404,
    isLoading,
    refetch,
  }
}
