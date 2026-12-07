"use client"

import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { mediaQueryOptions } from "@/components/smartrotom/behavior/media/regionState"
import {
  channel,
  channelsByIds,
  comments,
  playlist,
  playlistQueue,
  search,
  trending,
  uploads,
  video,
} from "../_services/youtubeService"

/**
 * Query hooks. Search, uploads and comments are infinite queries keyed by the
 * query or id, so Back restores them from the cache without another call.
 */

export function useTrending(region: string, hl: string) {
  return useQuery({
    queryKey: ["yt", "trending", region, hl],
    queryFn: () => trending(region, hl),
    ...mediaQueryOptions,
  })
}

/** Avatars for every channel on a page in one call. */
export function useChannelAvatars(ids: string[]) {
  const key = Array.from(new Set(ids)).sort().join(",")
  return useQuery({
    queryKey: ["yt", "avatars", key],
    queryFn: () => channelsByIds(ids),
    enabled: ids.length > 0,
    ...mediaQueryOptions,
  })
}

export function useVideo(id: string, enabled = true) {
  return useQuery({
    queryKey: ["yt", "video", id],
    queryFn: () => video(id),
    enabled: enabled && !!id,
    ...mediaQueryOptions,
  })
}

export function useChannel(id: string) {
  return useQuery({
    queryKey: ["yt", "channel", id],
    queryFn: () => channel(id),
    enabled: !!id,
    ...mediaQueryOptions,
  })
}

export function useUploads(playlistId?: string) {
  return useInfiniteQuery({
    queryKey: ["yt", "uploads", playlistId],
    queryFn: ({ pageParam }) => uploads(playlistId ?? "", pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextPageToken,
    enabled: !!playlistId,
    ...mediaQueryOptions,
  })
}

export function usePlaylist(listId?: string) {
  return useQuery({
    queryKey: ["yt", "playlist", listId],
    queryFn: () => playlist(listId ?? ""),
    enabled: !!listId,
    ...mediaQueryOptions,
  })
}

export function usePlaylistQueue(listId: string | undefined, currentId: string) {
  return useQuery({
    queryKey: ["yt", "queue", listId, currentId],
    queryFn: () => playlistQueue(listId ?? "", currentId),
    enabled: !!listId && !!currentId,
    ...mediaQueryOptions,
  })
}

export function useComments(videoId: string) {
  return useInfiniteQuery({
    queryKey: ["yt", "comments", videoId],
    queryFn: ({ pageParam }) => comments(videoId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextPageToken,
    enabled: !!videoId,
    ...mediaQueryOptions,
  })
}

/** `enabled` is false in the server-only scope: no search.list call at all. */
export function useSearch(q: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: ["yt", "search", q],
    queryFn: ({ pageParam }) => search(q, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextPageToken,
    enabled: enabled && q.trim().length > 0,
    ...mediaQueryOptions,
  })
}
