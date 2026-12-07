"use client"

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query"
import type {
  ClearHistoryResultDto,
  HistoryEntryResponseDto,
  HistoryPageDto,
  MediaFollowDto,
  MediaSettingsDto,
  RecordHistoryResultDto,
} from "@boffmedia/shared"
import {
  rotomAuthedDELETEOrThrow,
  rotomAuthedGETOrThrow,
  rotomAuthedPATCHOrThrow,
  rotomAuthedPUTOrThrow,
} from "@/services/boffAPI"
import type { HistoryItemKind } from "./deviceHistory"
import { mediaKeys, type MediaProvider } from "./mediaKeys"
import { mediaQueryOptions } from "./regionState"
import { useMediaIdentity } from "./useMediaIdentity"

/**
 * The library endpoints both apps call (plan D-40): follows, account history
 * and the media settings. They all need a player (an account without one gets
 * 403), so every hook is enabled only for `kind === "player"`; signed-out and
 * account visitors use deviceHistory instead. Optimism only where one boolean
 * flips on an idempotent write, with an exact rollback.
 */

const PAGE_SIZE = 20

/** Follows of the caller, newest first (the API caps them at 500). */
export function useFollows(provider?: MediaProvider) {
  const { kind, uuid } = useMediaIdentity()
  return useQuery({
    queryKey: mediaKeys.follows(uuid, provider),
    queryFn: () =>
      rotomAuthedGETOrThrow<MediaFollowDto[]>(`/media/follows${provider ? `?provider=${provider}` : ""}`),
    enabled: kind === "player",
    ...mediaQueryOptions,
    staleTime: 60_000,
  })
}

interface FollowVars {
  provider: MediaProvider
  channelId: string
}

type FollowSnapshot = Array<[readonly unknown[], MediaFollowDto[] | undefined]>

/** Edits every cached follows list that can hold the follow (the "all" list and its provider's). */
function editFollowLists(
  qc: ReturnType<typeof useQueryClient>,
  uuid: string | null,
  vars: FollowVars,
  edit: (list: MediaFollowDto[]) => MediaFollowDto[],
): FollowSnapshot {
  const snapshot: FollowSnapshot = qc.getQueriesData<MediaFollowDto[]>({ queryKey: mediaKeys.followsRoot(uuid) })
  for (const [key, list] of snapshot) {
    const scope = key[3]
    if (list && (scope === "all" || scope === vars.provider)) qc.setQueryData<MediaFollowDto[]>(key, edit(list))
  }
  return snapshot
}

function restoreFollowLists(qc: ReturnType<typeof useQueryClient>, snapshot: FollowSnapshot | undefined) {
  for (const [key, list] of snapshot ?? []) qc.setQueryData(key, list)
}

const sameFollow = (vars: FollowVars) => (f: MediaFollowDto) =>
  (f.provider as string) === vars.provider && f.channelId === vars.channelId

/**
 * Follow a channel (idempotent).
 */
export function useFollow() {
  const qc = useQueryClient()
  const { uuid } = useMediaIdentity()
  return useMutation({
    mutationFn: (vars: FollowVars) => rotomAuthedPUTOrThrow<MediaFollowDto>("/media/follows", vars),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: mediaKeys.followsRoot(uuid) })
      const row = {
        provider: vars.provider,
        channelId: vars.channelId,
        createdAt: new Date().toISOString(),
      } as MediaFollowDto
      const snapshot = editFollowLists(qc, uuid, vars, (list) =>
        list.some(sameFollow(vars)) ? list : [row, ...list],
      )
      return { snapshot }
    },
    onError: (_error, _vars, ctx) => restoreFollowLists(qc, ctx?.snapshot),
    onSettled: () => void qc.invalidateQueries({ queryKey: mediaKeys.followsRoot(uuid) }),
  })
}

export function useUnfollow() {
  const qc = useQueryClient()
  const { uuid } = useMediaIdentity()
  return useMutation({
    mutationFn: (vars: FollowVars) =>
      rotomAuthedDELETEOrThrow<void>(`/media/follows/${vars.provider}/${encodeURIComponent(vars.channelId)}`),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: mediaKeys.followsRoot(uuid) })
      const snapshot = editFollowLists(qc, uuid, vars, (list) => list.filter((f) => !sameFollow(vars)(f)))
      return { snapshot }
    },
    onError: (_error, _vars, ctx) => restoreFollowLists(qc, ctx?.snapshot),
    onSettled: () => void qc.invalidateQueries({ queryKey: mediaKeys.followsRoot(uuid) }),
  })
}

/**
 * The account history of one provider, newest first, a page at a time. Each
 * page carries `paused` (history is switched off: nothing new is recorded).
 * `resumable` keeps only entries with a saved position (Seguir viendo).
 */
export function useHistory(provider: MediaProvider, options: { resumable?: boolean; limit?: number } = {}) {
  const { kind, uuid } = useMediaIdentity()
  const resumable = options.resumable ?? false
  const limit = options.limit ?? PAGE_SIZE
  return useInfiniteQuery({
    queryKey: [...mediaKeys.history(uuid, provider, resumable), limit] as const,
    queryFn: ({ pageParam }) =>
      rotomAuthedGETOrThrow<HistoryPageDto>(
        `/media/history?provider=${provider}${resumable ? "&resumable=true" : ""}&page=${pageParam}&limit=${limit}`,
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled: kind === "player",
    ...mediaQueryOptions,
    staleTime: 30_000,
  })
}

/** The saved position of one item, `entry: null` when it was never watched. */
export function useHistoryItem(provider: MediaProvider, itemKind: HistoryItemKind, itemId: string, enabled = true) {
  const { kind, uuid } = useMediaIdentity()
  return useQuery({
    queryKey: mediaKeys.historyItem(uuid, provider, itemKind, itemId),
    queryFn: () =>
      rotomAuthedGETOrThrow<HistoryEntryResponseDto>(
        `/media/history/item/${provider}/${itemKind}/${encodeURIComponent(itemId)}`,
      ),
    enabled: kind === "player" && enabled && itemId !== "",
    ...mediaQueryOptions,
    staleTime: 0,
  })
}

export interface RecordHistoryVars {
  provider: MediaProvider
  itemKind: HistoryItemKind
  itemId: string
  positionSec?: number
  durationSec?: number
}

/**
 * Records a visit or a position. Not optimistic. While history is paused the
 * API answers `{ recorded: false, paused: true }` and writes nothing; writes are
 * throttled to 30 a minute per player, so callers keep their own cadence.
 */
export function useRecordHistory() {
  const qc = useQueryClient()
  const { uuid } = useMediaIdentity()
  return useMutation({
    mutationFn: (vars: RecordHistoryVars) => rotomAuthedPUTOrThrow<RecordHistoryResultDto>("/media/history", vars),
    onSuccess: (result, vars) => {
      if (result.recorded) {
        void qc.invalidateQueries({
          queryKey: mediaKeys.historyItem(uuid, vars.provider, vars.itemKind, vars.itemId),
        })
      }
    },
  })
}

export interface RemoveHistoryVars {
  provider: MediaProvider
  itemKind: HistoryItemKind
  itemId: string
}

/** Removes one entry from the lists at once and puts it back if the API refuses. */
export function useRemoveHistoryItem() {
  const qc = useQueryClient()
  const { uuid } = useMediaIdentity()
  return useMutation({
    mutationFn: (vars: RemoveHistoryVars) =>
      rotomAuthedDELETEOrThrow<void>(
        `/media/history/item/${vars.provider}/${vars.itemKind}/${encodeURIComponent(vars.itemId)}`,
      ),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: mediaKeys.historyRoot(uuid) })
      const snapshot = qc.getQueriesData<InfiniteData<HistoryPageDto>>({ queryKey: mediaKeys.historyRoot(uuid) })
      for (const [key, data] of snapshot) {
        if (!data) continue
        qc.setQueryData<InfiniteData<HistoryPageDto>>(key, {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.filter(
              (e) =>
                !((e.provider as string) === vars.provider && (e.itemKind as string) === vars.itemKind && e.itemId === vars.itemId),
            ),
          })),
        })
      }
      return { snapshot }
    },
    onError: (_error, _vars, ctx) => {
      for (const [key, data] of ctx?.snapshot ?? []) qc.setQueryData(key, data)
    },
    onSettled: (_data, _error, vars) => {
      void qc.invalidateQueries({ queryKey: mediaKeys.historyRoot(uuid) })
      void qc.invalidateQueries({
        queryKey: mediaKeys.historyItem(uuid, vars.provider, vars.itemKind, vars.itemId),
      })
    },
  })
}

/**
 * Clears one app's account history: MewTube clears `youtube`, MewTwitch clears
 * `twitch`, and the other app's history stays. Not optimistic: the caller confirms first.
 */
export function useClearHistory(provider: MediaProvider) {
  const qc = useQueryClient()
  const { uuid } = useMediaIdentity()
  return useMutation({
    mutationFn: () => rotomAuthedDELETEOrThrow<ClearHistoryResultDto>(`/media/history?provider=${provider}`),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: mediaKeys.historyRoot(uuid) })
      void qc.invalidateQueries({ queryKey: mediaKeys.historyItemRoot(uuid) })
    },
  })
}

/** History pause and the alert switches. Defaults from the API: false, false, true. */
export function useMediaSettings() {
  const { kind, uuid } = useMediaIdentity()
  return useQuery({
    queryKey: mediaKeys.settings(uuid),
    queryFn: () => rotomAuthedGETOrThrow<MediaSettingsDto>("/media/settings"),
    enabled: kind === "player",
    ...mediaQueryOptions,
    staleTime: 60_000,
  })
}

export type MediaSettingsPatch = Partial<MediaSettingsDto>

/** One switch flips at once; the API answers with the full settings, which become the query data. */
export function useUpdateMediaSettings() {
  const qc = useQueryClient()
  const { uuid } = useMediaIdentity()
  const key = mediaKeys.settings(uuid)
  return useMutation({
    mutationFn: (patch: MediaSettingsPatch) => rotomAuthedPATCHOrThrow<MediaSettingsDto>("/media/settings", patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<MediaSettingsDto>(key)
      if (previous) qc.setQueryData<MediaSettingsDto>(key, { ...previous, ...patch })
      return { previous }
    },
    onError: (_error, _patch, ctx) => qc.setQueryData(key, ctx?.previous),
    onSuccess: (settings) => qc.setQueryData(key, settings),
    onSettled: (_data, _error, patch) => {
      void qc.invalidateQueries({ queryKey: key })
      if (patch.historyPaused !== undefined) void qc.invalidateQueries({ queryKey: mediaKeys.historyRoot(uuid) })
    },
  })
}
