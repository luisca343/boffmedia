"use client"

import { useQuery } from "@tanstack/react-query"
import { ApiError, orThrow } from "@/services/boffAPI"
import { ProfileService } from "@/services/api/boffmedia/profileService"
import { queryErrorText } from "@/lib/query/errorText"
import { profileKeys } from "./keys"

/** A valid user id — the `enabled` gate for both profile queries. */
const isUserId = (userId?: number | null): userId is number => !!userId && userId > 0

/**
 * Fetches a user's trophy case; idle until a valid userId is available.
 *
 * `/perfil` and `/u/[handle]` both mount this next to `useUserActivity`, and the
 * profile tabs re-mount the view — deduplication and the shared cache are the
 * whole point of the conversion here.
 */
export function useUserTrophies(userId?: number | null) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: profileKeys.trophies(userId),
    queryFn: () => orThrow(ProfileService.getUserTrophies(userId as number)),
    enabled: isUserId(userId),
  })

  return {
    trophies: data ?? null,
    // Matches the old hook: no id means nothing is loading, not "loading forever".
    isLoading: isLoading && isUserId(userId),
    error: queryErrorText(error),
    refetch,
  }
}

/** Fetches a user's activity timeline; idle until a valid userId is available. */
export function useUserActivity(userId?: number | null, limit?: number) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: profileKeys.activity(userId, limit),
    queryFn: () => orThrow(ProfileService.getUserActivity(userId as number, limit)),
    enabled: isUserId(userId),
  })

  return {
    activity: data ?? [],
    isLoading: isLoading && isUserId(userId),
    error: queryErrorText(error),
    refetch,
  }
}

const isHandle = (handle?: string | null): handle is string => !!handle && handle.trim() !== ""

/** A 404 on a sub-resource of a profile that DID load means this API build does
 *  not serve it yet — the section is absent, not failed and not empty. */
const isMissing = (error: unknown) => error instanceof ApiError && error.statusCode === 404

/** A public profile by handle. `notFound` (404) and `error` are kept apart. */
export function usePublicProfile(handle: string) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: profileKeys.byHandle(handle),
    queryFn: () => orThrow(ProfileService.getByHandle(handle)),
    enabled: isHandle(handle),
  })
  const notFound = isMissing(error)
  return {
    profile: data ?? null,
    isLoading,
    notFound,
    error: notFound ? null : queryErrorText(error),
    refetch,
  }
}

/**
 * A profile's global standing — one row from the server instead of the whole
 * board. `unavailable` is true when the API does not serve the endpoint; the
 * caller hides the section rather than showing zeros.
 */
export function useProfileStanding(handle?: string | null) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: profileKeys.standing(handle),
    queryFn: () => orThrow(ProfileService.getStanding(handle as string)),
    enabled: isHandle(handle),
  })
  const unavailable = isMissing(error)
  return {
    standing: data ?? null,
    isLoading: isLoading && isHandle(handle),
    unavailable,
    error: unavailable ? null : queryErrorText(error),
    refetch,
  }
}

/** The public tournaments + events a profile took part in. Same `unavailable` rule. */
export function useProfileParticipation(handle?: string | null) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: profileKeys.participation(handle),
    queryFn: () => orThrow(ProfileService.getParticipation(handle as string)),
    enabled: isHandle(handle),
  })
  const unavailable = isMissing(error)
  return {
    participation: data ?? null,
    isLoading: isLoading && isHandle(handle),
    unavailable,
    error: unavailable ? null : queryErrorText(error),
    refetch,
  }
}
