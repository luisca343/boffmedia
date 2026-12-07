"use client"

import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { mediaQueryOptions } from "@/components/smartrotom/behavior/media/regionState"
import { twitchAPI } from "../_services/twitchAPI"

/**
 * Query hooks over the Helix route. Pages are infinite queries keyed by their
 * parameters, so Back restores them from the cache without another call (B-12).
 * The live room polls every 60 s (AM-02).
 */

export const POLL_MS = 60_000
const live = { ...mediaQueryOptions, staleTime: 30_000 }

/** The directory (24 per page). The rail reads its first page, so one key feeds both. */
export function useTopStreams() {
  return useInfiniteQuery({
    queryKey: ["tw", "streams", "top", 24],
    queryFn: ({ pageParam }) => twitchAPI.topStreams(24, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.cursor,
    ...live,
  })
}

/** The home strip (first 8) and the categories index (16 per page, cursor). */
export function useTopGames(first: number) {
  return useInfiniteQuery({
    queryKey: ["tw", "games", "top", first],
    queryFn: ({ pageParam }) => twitchAPI.topGames(first, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.cursor,
    ...mediaQueryOptions,
  })
}

export function useUsersByIds(ids: string[]) {
  const key = Array.from(new Set(ids)).sort().join(",")
  return useQuery({
    queryKey: ["tw", "users", "ids", key],
    queryFn: () => twitchAPI.usersByIds(ids),
    enabled: ids.length > 0,
    ...mediaQueryOptions,
  })
}

export function useUserByLogin(login: string) {
  return useQuery({
    queryKey: ["tw", "user", login.toLowerCase()],
    queryFn: () => twitchAPI.userByLogin(login),
    enabled: !!login,
    ...mediaQueryOptions,
  })
}

/** `data` is the stream, or `null` when the channel is not live. */
export function useStreamByLogin(login: string, poll = false) {
  return useQuery({
    queryKey: ["tw", "stream", login.toLowerCase()],
    queryFn: () => twitchAPI.streamByLogin(login),
    enabled: !!login,
    ...live,
    ...(poll ? { refetchInterval: POLL_MS } : {}),
  })
}

/** Who among these channel ids is live now (the rail's Siguiendo), polled every 60 s. */
export function useStreamsByUserIds(ids: string[]) {
  const key = Array.from(new Set(ids)).sort().join(",")
  return useQuery({
    queryKey: ["tw", "streams", "ids", key],
    queryFn: () => twitchAPI.streamsByUserIdsAll(ids),
    enabled: ids.length > 0,
    ...live,
    refetchInterval: POLL_MS,
  })
}

/** Titles and channels for history rows: clips and VODs by id, one call each. */
export function useClipsByIds(ids: string[]) {
  const key = Array.from(new Set(ids)).sort().join(",")
  return useQuery({
    queryKey: ["tw", "clips", "ids", key],
    queryFn: () => twitchAPI.clipsByIds(ids),
    enabled: ids.length > 0,
    ...mediaQueryOptions,
  })
}

export function useVideosByIds(ids: string[]) {
  const key = Array.from(new Set(ids)).sort().join(",")
  return useQuery({
    queryKey: ["tw", "videos", "ids", key],
    queryFn: () => twitchAPI.videosByIds(ids),
    enabled: ids.length > 0,
    ...mediaQueryOptions,
  })
}

/** Channels by login for the history rows (the channel column of live visits). */
export function useUsersByLogins(logins: string[]) {
  const key = Array.from(new Set(logins)).sort().join(",")
  return useQuery({
    queryKey: ["tw", "users", "logins", key],
    queryFn: () => twitchAPI.usersByLogins(logins),
    enabled: logins.length > 0,
    ...mediaQueryOptions,
  })
}

export function useChannelInfo(id: string) {
  return useQuery({
    queryKey: ["tw", "channel", id],
    queryFn: () => twitchAPI.channelById(id),
    enabled: !!id,
    ...mediaQueryOptions,
  })
}

/** Followers show only when Twitch hands the number over; a failure leaves `data` undefined. */
export function useFollowerTotal(id: string, poll = false) {
  return useQuery({
    queryKey: ["tw", "followers", id],
    queryFn: () => twitchAPI.followerTotal(id),
    enabled: !!id,
    ...mediaQueryOptions,
    retry: false,
    ...(poll ? { refetchInterval: POLL_MS, staleTime: 30_000 } : {}),
  })
}

export function useUserVideos(userId: string) {
  return useQuery({
    queryKey: ["tw", "videos", userId],
    queryFn: () => twitchAPI.userVideos(userId, 20),
    enabled: !!userId,
    ...mediaQueryOptions,
  })
}

export function useGame(id: string) {
  return useQuery({
    queryKey: ["tw", "game", id],
    queryFn: () => twitchAPI.gameById(id),
    enabled: !!id,
    ...mediaQueryOptions,
  })
}

export function useStreamsForGame(id: string) {
  return useInfiniteQuery({
    queryKey: ["tw", "streams", "game", id],
    queryFn: ({ pageParam }) => twitchAPI.streamsForGame(id, 24, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.cursor,
    enabled: !!id,
    ...live,
  })
}

export function useSearch(q: string) {
  return useQuery({
    queryKey: ["tw", "search", q],
    queryFn: () => twitchAPI.search(q),
    enabled: q.length > 0,
    ...mediaQueryOptions,
  })
}

export function useClip(id: string) {
  return useQuery({
    queryKey: ["tw", "clip", id],
    queryFn: () => twitchAPI.clipById(id),
    enabled: !!id,
    ...mediaQueryOptions,
  })
}

export function useVideo(id: string) {
  return useQuery({
    queryKey: ["tw", "video", id],
    queryFn: () => twitchAPI.videoById(id),
    enabled: !!id,
    ...mediaQueryOptions,
  })
}
