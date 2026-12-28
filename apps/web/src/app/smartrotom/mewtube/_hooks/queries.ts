"use client"

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { CreateMediaSourceDto, MediaSourceDto, SavedStateDto, SavedVideosPageDto, ServerRailsDto, WeeklyRankingDto } from "@boffmedia/shared"
import { mediaKeys } from "@/components/smartrotom/behavior/media/mediaKeys"
import { mediaQueryOptions } from "@/components/smartrotom/behavior/media/regionState"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import {
  rotomAuthedDELETEOrThrow,
  rotomAuthedGETOrThrow,
  rotomAuthedPOSTOrThrow,
  rotomAuthedPUTOrThrow,
  rotomGETOrThrow,
} from "@/services/boffAPI"
import { videosByIds } from "../_services/youtubeService"

/**
 * MewTube's app-only endpoints (plan D-40). Shared account and library queries
 * live in components/smartrotom/behavior/media. A 503 or 422 reaches the screen
 * as the thrown coded error, which `toRegionState` turns into an error region:
 * an error never reads as empty, and an empty array means the rail is absent.
 */

const TEN_MINUTES = 10 * 60_000

/** The server's rails: featured, replays, guides and creators. Public. */
export function useServerRails() {
  return useQuery({
    queryKey: mediaKeys.rails(),
    queryFn: () => rotomGETOrThrow<ServerRailsDto>("/mewtube/server-rails"),
    ...mediaQueryOptions,
    staleTime: TEN_MINUTES,
  })
}

/** Every channelId on any rail: the set behind the "Canal del servidor" label (D-42). */
export function useServerChannelIds() {
  return useQuery({
    queryKey: mediaKeys.rails(),
    queryFn: () => rotomGETOrThrow<ServerRailsDto>("/mewtube/server-rails"),
    ...mediaQueryOptions,
    staleTime: TEN_MINUTES,
    select: (rails): ReadonlySet<string> => {
      const ids = new Set<string>()
      const all = [rails.featured, ...rails.replays, ...rails.guides, ...rails.creators]
      for (const video of all) if (video) ids.add(video.channelId)
      return ids
    },
  })
}

/** Curated sources, WINGULL2_ADMIN only; anyone else never calls the route. */
export function useAdminSources() {
  const { isRotomAdmin } = useMediaIdentity()
  return useQuery({
    queryKey: mediaKeys.adminSources(),
    queryFn: () => rotomAuthedGETOrThrow<MediaSourceDto[]>("/media/admin/sources"),
    enabled: isRotomAdmin,
    ...mediaQueryOptions,
    staleTime: 60_000,
  })
}

/** Adding or removing a source changes the rails, the creators and the wall as well (D-40). */
function useSourceInvalidation() {
  const qc = useQueryClient()
  return () =>
    Promise.all(
      [mediaKeys.adminSources(), mediaKeys.rails(), mediaKeys.creators(), mediaKeys.wall()].map((queryKey) =>
        qc.invalidateQueries({ queryKey }),
      ),
    )
}

/** Not optimistic: the API checks the source upstream first (400, 409, 422 and 503 carry a MEDIA_* code). */
export function useAddSource() {
  const invalidate = useSourceInvalidation()
  return useMutation({
    mutationFn: (dto: Omit<CreateMediaSourceDto, "server">) =>
      rotomAuthedPOSTOrThrow<MediaSourceDto>("/media/admin/sources", dto),
    onSuccess: invalidate,
  })
}

export function useRemoveSource() {
  const invalidate = useSourceInvalidation()
  return useMutation({
    mutationFn: (id: number) => rotomAuthedDELETEOrThrow<void>(`/media/admin/sources/${id}`),
    onSuccess: invalidate,
  })
}

// ─── Saved videos and the weekly ranking (P3) ─────────────────────────────────

export type SavedKind = "later" | "liked"

const SAVED_PAGE = 20

/** Whether the caller saved or liked one video. Players only; the toggles read this. */
export function useSavedState(videoId: string) {
  const { kind, uuid } = useMediaIdentity()
  return useQuery({
    queryKey: mediaKeys.savedState(uuid, videoId),
    queryFn: () => rotomAuthedGETOrThrow<SavedStateDto>(`/mewtube/saved/state/${encodeURIComponent(videoId)}`),
    enabled: kind === "player" && videoId !== "",
    ...mediaQueryOptions,
    staleTime: 60_000,
  })
}

/** The caller's Ver más tarde or Me gusta list, newest first, a page at a time. */
export function useSaved(savedKind: SavedKind, limit = SAVED_PAGE) {
  const { kind, uuid } = useMediaIdentity()
  return useInfiniteQuery({
    queryKey: [...mediaKeys.saved(uuid, savedKind), limit] as const,
    queryFn: ({ pageParam }) =>
      rotomAuthedGETOrThrow<SavedVideosPageDto>(`/mewtube/saved?kind=${savedKind}&page=${pageParam}&limit=${limit}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled: kind === "player",
    ...mediaQueryOptions,
    staleTime: 30_000,
  })
}

/**
 * Save or unsave one video in `savedKind`. The writes are idempotent, so the
 * savedState flips at once and rolls back exactly on failure; 409
 * MEDIA_SAVED_LIMIT arrives as the thrown error for the caller to word.
 */
export function useToggleSaved(savedKind: SavedKind) {
  const qc = useQueryClient()
  const { uuid } = useMediaIdentity()
  return useMutation({
    mutationFn: ({ videoId, on }: { videoId: string; on: boolean }) => {
      const url = `/mewtube/saved/${savedKind}/${encodeURIComponent(videoId)}`
      return on ? rotomAuthedPUTOrThrow<void>(url, {}) : rotomAuthedDELETEOrThrow<void>(url)
    },
    onMutate: async ({ videoId, on }) => {
      const key = mediaKeys.savedState(uuid, videoId)
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<SavedStateDto>(key)
      qc.setQueryData<SavedStateDto>(key, { later: false, liked: false, ...previous, [savedKind]: on })
      return { key, previous }
    },
    onError: (_error, _vars, ctx) => {
      if (ctx) qc.setQueryData(ctx.key, ctx.previous)
    },
    onSettled: (_data, _error, { videoId }) => {
      void qc.invalidateQueries({ queryKey: mediaKeys.savedState(uuid, videoId) })
      void qc.invalidateQueries({ queryKey: mediaKeys.saved(uuid, savedKind) })
    },
  })
}

/**
 * The most watched on Boffmedia this week, in order and without counts (the
 * server sends none). Public; titles, thumbnails and durations come from
 * `useVideosByIds` on these ids.
 */
export function useWeeklyRanking() {
  return useQuery({
    queryKey: mediaKeys.ranking(),
    queryFn: () => rotomGETOrThrow<WeeklyRankingDto>("/mewtube/ranking/week"),
    ...mediaQueryOptions,
    staleTime: TEN_MINUTES,
  })
}

/** YouTube snapshots for a list of ids (one call per 50, 1 unit), in the order given. */
export function useVideosByIds(ids: string[]) {
  const key = ids.join(",")
  return useQuery({
    queryKey: ["yt", "videos", key],
    queryFn: () => videosByIds(ids),
    enabled: ids.length > 0,
    ...mediaQueryOptions,
  })
}
