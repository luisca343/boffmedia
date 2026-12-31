"use client"

import { AppQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import type { QuestData } from "../_types"
import { normalizeStatus } from "../_utils/status"
import { currentStage } from "../_utils/story"
import { keepKnown, pin, readTracked, replace, unpin, writeTracked, type TrackedStorage } from "../_utils/tracked"
import { useQuestSystem } from "./queries"

/** What `track` did: pinned it, found it already pinned, or needs the player to pick one to replace. */
export type TrackOutcome = "pinned" | "same" | "ask"

interface BoardValue extends ReturnType<typeof useQuestSystem> {
  /** The paper the letter is open on, or null when the desk is clear. */
  openQuest: QuestData | null
  open: (quest: QuestData | null) => void
  /**
   * The quest last picked — a letter opened on El Tablón, or a card chosen on La
   * Trama. Kept after the letter closes so La Trama opens on it. Not stored: the
   * layout outlives every route, so context state is enough.
   */
  selectedId: number | null
  select: (id: number | null) => void
  /**
   * The quests pinned to En ruta, in the order the player pinned them (A4: up to three).
   * With nothing pinned, the first quest in progress stands in as the single default.
   */
  trackedQuests: QuestData[]
  /** The papers on En ruta are the player's pins, not the stand-in. */
  hasPinned: boolean
  /** Pins a quest. At three it opens the replace prompt instead and answers "ask". */
  track: (quest: QuestData) => TrackOutcome
  untrack: (quest: QuestData) => void
  /** Pinned by the player rather than defaulted — drives the button's state. */
  isTracked: (quest: QuestData) => boolean
  /** The quest waiting for the player to pick which pin it replaces (B-78), or null. */
  replaceFor: QuestData | null
  /** The pinned quest `replaceFor` takes the place of; closes the prompt. */
  confirmReplace: (out: QuestData) => void
  /** Closes the prompt and changes nothing. */
  cancelReplace: () => void
}

const BoardContext = createContext<BoardValue | null>(null)

/** `localStorage`, or null where reading it throws (blocked storage, private mode). */
function browserStorage(): TrackedStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

/**
 * Which quest is being read, and which ones are pinned to En ruta. Both are UI
 * state, not server state: the game has no "tracked quest" concept, so the pins
 * live in localStorage and fall back to the first ACTIVE quest.
 */
function BoardState({ children }: { children: ReactNode }) {
  const system = useQuestSystem()
  const [openId, setOpenId] = useState<number | null>(null)
  const [pinnedIds, setPinnedIds] = useState<number[]>([])
  const [replaceId, setReplaceId] = useState<number | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)

  // Read before the quests arrive, so nothing is filtered yet: a slow read must not wipe the pins.
  useEffect(() => {
    setPinnedIds(readTracked(browserStorage()))
  }, [])

  // Once the quests are read, ids the data no longer has go (A4), here and in storage.
  const { isLoading, error, quests } = system
  useEffect(() => {
    if (isLoading || error || quests.length === 0) return
    setPinnedIds((current) => {
      const kept = keepKnown(Array.from(new Set(current.map(id => currentStage(id, quests)))), quests.map((quest) => quest.id))
      if (kept.length === current.length && kept.every((id, i) => id === current[i])) return current
      writeTracked(browserStorage(), kept)
      return kept
    })
  }, [isLoading, error, quests])

  const commit = useCallback((next: number[]) => {
    setPinnedIds(next)
    writeTracked(browserStorage(), next)
  }, [])

  const value = useMemo<BoardValue>(() => {
    const byId = (id: number | null) => (id == null ? undefined : system.quests.find((quest) => quest.id === currentStage(id, system.quests)))
    // A pinned quest that has since been completed stops being on the route (and stops taking a slot).
    const pinned = pinnedIds
      .map(byId)
      .filter((quest): quest is QuestData => quest !== undefined && normalizeStatus(quest) === "ACTIVE")
    const fallback = system.quests.find((quest) => normalizeStatus(quest) === "ACTIVE")
    const effectiveIds = pinned.map((quest) => quest.id)
    const replaceFor = byId(replaceId) ?? null

    return {
      ...system,
      openQuest: byId(openId) ?? null,
      open: (quest) => {
        setOpenId(quest?.id ?? null)
        if (quest) setSelectedId(quest.id)
      },
      selectedId: selectedId == null ? null : currentStage(selectedId, system.quests),
      select: setSelectedId,
      trackedQuests: pinned.length > 0 ? pinned : fallback ? [fallback] : [],
      hasPinned: pinned.length > 0,
      track: (quest) => {
        const result = pin(effectiveIds, quest.id)
        if (result.kind === "full") {
          setReplaceId(quest.id)
          return "ask"
        }
        if (result.kind === "pinned") commit(result.ids)
        return result.kind
      },
      untrack: (quest) => commit(unpin(effectiveIds, quest.id)),
      isTracked: (quest) => effectiveIds.includes(quest.id),
      replaceFor,
      confirmReplace: (out) => {
        if (replaceFor) commit(replace(effectiveIds, out.id, replaceFor.id))
        setReplaceId(null)
      },
      cancelReplace: () => setReplaceId(null),
    }
  }, [system, openId, pinnedIds, replaceId, selectedId, commit])

  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>
}

export function BoardProvider({ children }: { children: ReactNode }) {
  return (
    <AppQueryProvider>
      <BoardState>{children}</BoardState>
    </AppQueryProvider>
  )
}

export function useBoard() {
  const value = useContext(BoardContext)
  if (!value) throw new Error("useBoard debe usarse dentro de <BoardProvider>")
  return value
}
