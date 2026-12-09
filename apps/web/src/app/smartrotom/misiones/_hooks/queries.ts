"use client"

import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { getMcUserData, getMisiones } from "@/services/mcef/mcefApi"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { MazmorraService } from "@/services/api/smartrotom/mazmorraService"
import type { IDialogue, NPC, QuestData } from "../_types"
import type { PlayerPos } from "../_utils/geo"

/**
 * The board's single fetch. The mod answers for whoever's client is asking, so
 * status and progress arrive already resolved — hence no uuid here.
 */
export function useQuestSystem() {
  const t = useTranslations("misiones.errors")
  const query = useQuery({
    queryKey: ["misiones"],
    staleTime: 60_000,
    queryFn: async () => {
      const result = await getMisiones()
      if (!result.data) throw new Error(result.error ?? "misiones/unreadable")
      return result.data
    },
  })

  const quests = useMemo<QuestData[]>(() => query.data?.quests ?? [], [query.data])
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

  // Outside the game the bridge does not exist, so the read always fails and a
  // retry cannot help (DD-14): callers drop «Volver a leer» when this is set.
  const outsideGame = !query.data && Boolean(query.error) && !isMinecraft()

  // An error is only an error when there is nothing to show; a failed refetch
  // that kept the last read is a stale read instead.
  const error = query.data || !query.error ? null : outsideGame ? t("outsideGame") : t("unreadable")
  const staleRead = Boolean(query.data) && query.isRefetchError

  return {
    quests,
    npcs,
    dialogs,
    isLoading: query.isLoading,
    error,
    staleRead,
    /** When the data on screen was last read, ms since epoch (0 before any read). */
    readAt: query.dataUpdatedAt,
    outsideGame,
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

export const misionesKeys = {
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
