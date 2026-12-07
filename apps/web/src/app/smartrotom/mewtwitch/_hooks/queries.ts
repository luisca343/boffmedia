"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { ServerCreatorDto, WallDto } from "@boffmedia/shared"
import { mediaKeys } from "@/components/smartrotom/behavior/media/mediaKeys"
import { mediaQueryOptions } from "@/components/smartrotom/behavior/media/regionState"
import { rotomGETOrThrow } from "@/services/boffAPI"
import { twitchAPI } from "../_services/twitchAPI"

/**
 * MewTwitch's app-only endpoints (plan D-40, D-44, D-45). Failures arrive as the
 * coded error for `toRegionState`; an error never reads as an empty wall.
 */

const TEN_MINUTES = 10 * 60_000

/** Who of the server is live now, most viewers first, plus the next scheduled stream. Polls every 60 s, never in a background tab. */
export function useWall(enabled = true) {
  return useQuery({
    queryKey: mediaKeys.wall(),
    queryFn: () => rotomGETOrThrow<WallDto>("/mewtwitch/wall"),
    enabled,
    ...mediaQueryOptions,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    // Data already on screen stays when a refetch fails (toRegionState rule 1).
    placeholderData: keepPreviousData,
  })
}

/** Twitch creators of the server set (linked players and curated channels). */
export function useServerCreators() {
  return useQuery({
    queryKey: mediaKeys.creators(),
    queryFn: () => rotomGETOrThrow<ServerCreatorDto[]>("/mewtwitch/server-creators"),
    ...mediaQueryOptions,
    staleTime: TEN_MINUTES,
  })
}

/** Twitch user ids of the creators whose source is `linked` (a player's own channel, D-42). */
export function useLinkedCreatorIds() {
  return useQuery({
    queryKey: mediaKeys.creators(),
    queryFn: () => rotomGETOrThrow<ServerCreatorDto[]>("/mewtwitch/server-creators"),
    ...mediaQueryOptions,
    staleTime: TEN_MINUTES,
    select: (creators): ReadonlySet<string> =>
      new Set(creators.filter((c) => c.source === "linked").map((c) => c.twitchUserId)),
  })
}

/** True when this login is a linked server creator (BOFF badge, square head). Pure: pass the creators. */
export function isLinkedLogin(creators: readonly ServerCreatorDto[] | undefined, login: string): boolean {
  if (!creators) return false
  const wanted = login.toLowerCase()
  return creators.some((c) => c.source === "linked" && c.login.toLowerCase() === wanted)
}

/** Upcoming segments of one channel; `[]` means nothing is planned (the route turns Helix's 404 into 200). */
export function useSchedule(broadcasterId: string | undefined) {
  return useQuery({
    queryKey: mediaKeys.schedule(broadcasterId ?? ""),
    queryFn: () => twitchAPI.schedule(broadcasterId as string),
    enabled: !!broadcasterId,
    ...mediaQueryOptions,
    staleTime: 15 * 60_000,
  })
}
