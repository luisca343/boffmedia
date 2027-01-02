"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { getMcUserData, getMisiones } from "@/services/mcef/mcefApi"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { MazmorraService } from "@/services/api/smartrotom/mazmorraService"
import { MisionesService } from "@/services/api/smartrotom/misionesService"
import type { UserQuestData } from "@boffmedia/shared"
import type { UserQuestData as GameQuestData } from "@/types/misiones"
import { ApiError } from "@/services/http/core"
import { useBoffSession } from "@/services/useBoffSession"
import type { IDialogue, NPC, QuestData } from "../_types"
import { readPosters } from "../_utils/memories"
import { groupStory } from "../_utils/story"
import { failureOf, type QuestActionKind } from "../_utils/actions"
import { eventsByQuest, openEvents } from "../_utils/events"
import type { PlayerPos } from "../_utils/geo"

/**
 * Where the board's data comes from. `game` is the mod's own read over MCEF;
 * `api` is a signed-in, linked session on the website reading /misiones/me.
 * `signedOut` and `unlinked` read nothing: the first never sends a request
 * (B-74), the second knows from the session or a 403 that no player exists to
 * read (B-75).
 */
export type QuestSource = "game" | "api" | "signedOut" | "unlinked"

/** The status of a /me failure, or 0 when it was not an HTTP answer. */
function statusOf(error: unknown) {
  return error instanceof ApiError ? error.statusCode : 0
}

/**
 * The /me body in the shape the board already reads. The API types `npcLocations`
 * optional and `status` as its own enum; the board needs the list present and the
 * local enum, so this is the one place the two meet.
 */
function fromApi(data: UserQuestData): GameQuestData {
  return {
    recuerdos: "recuerdos" in data ? data.recuerdos : undefined,
    quests: data.quests as unknown as QuestData[],
    // Nothing reads the categories (the API sends an array, the game a record), so they stay empty.
    categories: {},
    dialogs: data.dialogs.map((dialog) => ({ ...dialog, npcLocations: dialog.npcLocations ?? [] })) as unknown as IDialogue[],
    npcs: [],
  }
}

/**
 * The board's single fetch. The mod answers for whoever's client is asking, so
 * status and progress arrive already resolved — hence no uuid here. Outside the
 * game the same shape comes from /me, which the API resolves from the session.
 */
export function useQuestSystem() {
  const storyTitle = useTranslations("misiones.story")
  const t = useTranslations("misiones.errors")
  const { session, status } = useBoffSession()
  const inGame = typeof window !== "undefined" && isMinecraft()

  const sessionPending = !inGame && status === "loading"
  const source: QuestSource = inGame
    ? "game"
    : status === "unauthenticated"
      ? "signedOut"
      : status === "authenticated" && !session?.user?.smartRotomUser?.uuid
        ? "unlinked"
        : "api"

  const query = useQuery({
    queryKey: source === "api" ? ["misiones", "me", session?.user?.smartRotomUser?.uuid ?? null] : ["misiones", source, session?.user?.smartRotomUser?.uuid ?? null],
    staleTime: source === "game" ? 0 : 60_000,
    ...(source === "game" ? { gcTime: 0 } : {}),
    enabled: source === "game" || (source === "api" && !sessionPending),
    // /me is one read per visit: a 503 or 403 is shown, not retried behind the
    // reader's back. The in-game read keeps the provider's default.
    ...(source === "api" ? { retry: false } : {}),
    queryFn: async () => {
      if (source === "api") return fromApi(await MisionesService.getMyQuests())
      const result = await getMisiones()
      if (!result.data) throw new Error(result.error ?? "misiones/unreadable")
      return result.data
    },
  })

  const quests = useMemo<QuestData[]>(() => groupStory(query.data?.quests ?? []).map(q =>
    q.storyHistory ? { ...q, name: storyTitle("title") } : q
  ), [query.data, storyTitle])
  const dialogs = useMemo<IDialogue[]>(() => query.data?.dialogs ?? [], [query.data])

  /** The givers, deduped by dialog — the key `npcForQuest` looks up. */
  const npcs = useMemo<NPC[]>(() => {
    const byDialog = new Map<number, NPC>()
    for (const dialog of query.data?.dialogs ?? []) {
      for (const loc of dialog.npcLocations ?? []) {
        if (byDialog.has(dialog.id)) continue
        byDialog.set(dialog.id, { name: loc.name, skin: loc.skin, dialogId: dialog.id })
      }
    }
    return [...byDialog.values()]
  }, [query.data])

  // /me says what the session could not: 401 is an expired or revoked session
  // (sign in again), 403 is a session with no linked player.
  const denied = source === "api" ? statusOf(query.error) : 0
  const effectiveSource: QuestSource = denied === 401 ? "signedOut" : denied === 403 ? "unlinked" : source

  // An error is only an error when there is nothing to show; a failed refetch
  // that kept the last read is a stale read instead.
  const error =
    effectiveSource === "signedOut"
      ? t("signedOut")
      : effectiveSource === "unlinked"
        ? t("unlinked")
        : query.data || !query.error
          ? null
          : t("unreadable")
  const staleRead = Boolean(query.data) && query.isRefetchError

  return {
    posters: error || staleRead || sessionPending ? null : readPosters(query.data?.recuerdos),
    galleryKey: source + (session?.user?.smartRotomUser?.uuid ?? ""),
    quests,
    npcs,
    dialogs,
    isLoading: sessionPending || query.isLoading,
    error,
    staleRead,
    /** Where this read comes from; every state but `game` and `api` shows a memo, not quests. */
    source: effectiveSource,
    /** When the data on screen was last read, ms since epoch (0 before any read). */
    readAt: query.dataUpdatedAt,
    refetch: query.refetch,
  }
}

export interface PlayerPosition extends PlayerPos {
  y: number
  /** The save name, not the dimension. */
  world: string
}

/**
 * Where the player stands, for the distance on En ruta. Game only: outside it
 * the bridge answers 500 with zeros, which must never read as «at the origin»,
 * so only a 200 is accepted (B-20). Refetches on window focus because walking
 * 50 blocks and alt-tabbing back is how the number refreshes. The `misiones`
 * prefix lets «Volver a leer» refetch both reads.
 */
export function usePlayerPosition() {
  const query = useQuery({
    queryKey: ["misiones", "position"],
    enabled: typeof window !== "undefined" && isMinecraft(),
    staleTime: 0,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<PlayerPosition | null> => {
      const result = await getMcUserData()
      if (result.status !== 200 || !result.data) return null
      const { x, y, z, world, dimension } = result.data
      return { x, y, z, world, dimension }
    },
  })
  return { position: query.data ?? null, refetch: query.refetch }
}

/**
 * Every quest on the quest server, for the event admin's picker. Not the player's own
 * board: staff pick quests they may never have taken, and the API checks event quest
 * ids against this same catalogue.
 */
export function useQuestCatalogue(enabled = true) {
  const uuid = useRotomUuid()
  const query = useQuery({
    queryKey: [...misionesKeys.catalogue, uuid],
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: () => MisionesService.getQuestCatalogue(),
  })
  const quests = useMemo(
    () => (query.data?.quests ?? []).map((quest) => ({ id: quest.id, name: quest.name })),
    [query.data],
  )
  return { quests, isLoading: query.isLoading, isError: query.isError && !query.data }
}

export const misionesKeys = {
  catalogue: ["misiones", "catalogue"] as const,
  openEvents: ["misiones", "events", "open"] as const,
  events: ["misiones", "events", "all"] as const,
  dungeonRanking: (limit?: number) => ["misiones", "dungeon-ranking", limit ?? null] as const,
  dungeonStats: (uuid: string) => ["misiones", "dungeon-stats", uuid] as const,
}

/** The dungeon leaderboard. Runs are written by the mod (POST /dungeons/run); read-only here. */
export function useDungeonRanking(limit?: number) {
  return useQuery({
    queryKey: misionesKeys.dungeonRanking(limit),
    staleTime: 60_000,
    queryFn: async () => {
      const result = await MazmorraService.getRanking(limit)
      if (!result.success) throw new Error(result.error || result.message || `HTTP ${result.statusCode}`)
      return result.data ?? []
    },
  })
}

/**
 * The signed-in player's own dungeon stats, keyed by uuid — mirrors
 * useArcadeStreak's enabled-on-uuid gate. Only a 404 means "no runs yet" and resolves
 * to `null`; any other failure throws so the page can offer a retry instead of
 * claiming the player has never played.
 */
export function useDungeonPlayerStats() {
  const uuid = useRotomUuid()
  return useQuery({
    queryKey: misionesKeys.dungeonStats(uuid ?? ""),
    enabled: Boolean(uuid),
    queryFn: async () => {
      const result = await MazmorraService.getPlayerStats(uuid as string)
      if (result.statusCode === 404) return null
      if (!result.success) throw new Error(result.error || result.message || `HTTP ${result.statusCode}`)
      return result.data ?? null
    },
  })
}

/** The clock the boards read, ticking once a minute: time left is rounded to the minute, so faster is wasted work. */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

/**
 * The event missions open right now, the same read in game and on the website (only quests visible to the linked player).
 * It never blocks a board: a failed read is no events, not an error. The server only sends open events,
 * and the list is filtered again against the clock every minute so a stale cache or a window that closes
 * while the board is open stops marking its papers (B-87).
 */
export function useOpenEvents(enabled = true) {
  const now = useNow()
  const uuid = useRotomUuid()
  const query = useQuery({
    queryKey: [...misionesKeys.openEvents, uuid],
    enabled: enabled && !!uuid,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
    queryFn: () => MisionesService.getOpenEvents(),
  })
  const events = useMemo(() => openEvents(query.data ?? [], now), [query.data, now])
  const byQuest = useMemo(() => eventsByQuest(events), [events])
  return { events, byQuest, now }
}

/**
 * Accept, abandon or finish a quest from the website. The board refetches /me afterwards, and the
 * mutation stays pending until that refetch lands, so the letter never shows the old status next to
 * a finished action. No retry: a repeated accept could land twice.
 */
export function useQuestAction() {
  const client = useQueryClient()
  const { session } = useBoffSession()
  const uuid = session?.user?.smartRotomUser?.uuid ?? null
  return useMutation({
    retry: false,
    mutationFn: ({ questId, action }: { questId: number; action: QuestActionKind }) => MisionesService.questAction(questId, action),
    onSuccess: () => client.invalidateQueries({ queryKey: ["misiones", "me", uuid] }),
    // A 409 means the board was stale («ya no está en ese estado»): reread /me so the letter shows
    // what is true now. The other failures leave the state as it was.
    onError: (error) => {
      if (error instanceof ApiError && failureOf(error.statusCode, error.code) === "refused") {
        return client.invalidateQueries({ queryKey: ["misiones", "me", uuid] })
      }
    },
  })
}
