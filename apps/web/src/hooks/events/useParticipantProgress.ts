"use client"

import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { orThrow } from "@/services/boffAPI"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import { queryErrorText } from "@/lib/query/errorText"
import { eventKeys } from "./keys"

/** One achievement's progress for one participant, normalised. */
export interface AchievementProgress {
  achievementId: number
  current: number
  /** Target count, when the payload carries it. */
  max: number | null
  completed: boolean
  completedAt: string | null
}

// The endpoint is typed `AchievementWithProgress[]` (achievement fields at the
// top level), but the repository returns progress rows with the achievement
// NESTED under `achievement`. Read both shapes so neither breaks this.
interface ProgressRow {
  achievementId?: number
  id?: number
  currentProgress?: number | null
  isCompleted?: boolean | null
  completedAt?: string | null
  maxProgress?: number | null
  achievement?: { id?: number; maxProgress?: number | null } | null
}

export function normalizeProgress(rows: unknown): Map<number, AchievementProgress> {
  const out = new Map<number, AchievementProgress>()
  if (!Array.isArray(rows)) return out
  for (const raw of rows as ProgressRow[]) {
    const id = raw.achievementId ?? raw.achievement?.id ?? raw.id
    if (typeof id !== "number") continue
    const max = raw.achievement?.maxProgress ?? raw.maxProgress ?? null
    out.set(id, {
      achievementId: id,
      current: Math.max(0, Number(raw.currentProgress) || 0),
      max: typeof max === "number" && max > 0 ? max : null,
      completed: raw.isCompleted === true,
      completedAt: raw.completedAt ?? null,
    })
  }
  return out
}

/**
 * The viewer's progress in one event, keyed by achievement id. Idle until the
 * caller knows the participant id — an anonymous or non-member viewer has none.
 */
export function useParticipantProgress(eventId: number, participantId?: number | null) {
  const enabled = Number.isFinite(eventId) && eventId > 0 && participantId != null && participantId > 0
  const { data, error, isLoading } = useQuery({
    queryKey: eventKeys.progress(eventId, participantId),
    queryFn: () => orThrow(EventsService.getParticipantProgressByEvent(eventId, participantId as number)),
    enabled,
  })
  const progress = useMemo(() => (data ? normalizeProgress(data) : null), [data])
  return {
    /** Null until loaded (or when there is no participant). */
    progress,
    isLoading: isLoading && enabled,
    error: queryErrorText(error),
  }
}
