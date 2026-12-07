"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { recordDevice } from "@/components/smartrotom/behavior/media/deviceHistory"
import { useHistoryItem, useRecordHistory } from "@/components/smartrotom/behavior/media/libraryQueries"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { clampPosition, resumeFrom, shouldSave, type SaveReason } from "../_utils/progress"
import type { PlayerApi } from "./useYouTubePlayer"

/** How often a playing video asks the floor in `shouldSave` whether a write is due. */
const TICK_MS = 5_000

export interface WatchProgress {
  /** Seconds to resume from (already applied to the player), or null when there is nothing to resume. */
  resume: number | null
  /** Back to 0:00 and hides the notice. */
  startOver: () => void
}

/**
 * Saves how far a player got in a video and offers to pick up there (plan D-49).
 * Players write to the account history at most every 15 s while playing, and
 * on pause, seek, tab hidden and when the screen is left (no sendBeacon: it
 * cannot carry the Bearer). A stored position between 5 % and 95 % is applied
 * to the player once it is ready; `resume` drives ResumeNotice. Signed-out and
 * account visitors get no position: the visit goes to the device history when
 * `deviceSnapshot` (the shape the device Historial draws) is given.
 */
export function useWatchProgress(
  videoId: string,
  player: PlayerApi,
  options: { deviceSnapshot?: Record<string, unknown> } = {},
): WatchProgress {
  const { kind } = useMediaIdentity()
  const isPlayer = kind === "player"
  const item = useHistoryItem("youtube", "video", videoId, isPlayer)
  const record = useRecordHistory()
  const recordRef = useRef(record.mutate)

  const latest = useRef({ time: 0, duration: 0 })
  const lastSaved = useRef<number | null>(null)

  const save = useCallback(
    (reason: SaveReason, position?: number) => {
      if (!isPlayer || !videoId) return
      const { time, duration } = latest.current
      if (duration <= 0) return
      const now = Date.now()
      if (!shouldSave(lastSaved.current, now, reason)) return
      lastSaved.current = now
      recordRef.current({
        provider: "youtube",
        itemKind: "video",
        itemId: videoId,
        positionSec: clampPosition(position ?? time, duration),
        durationSec: Math.floor(duration),
      })
    },
    [isPlayer, videoId],
  )
  const saveRef = useRef(save)

  // Refs follow the committed render, after the cleanups: when the video changes, the cleanup of
  // the old one still sees the old video's id and position, never the new id with a stale time.
  useEffect(() => {
    recordRef.current = record.mutate
    latest.current = { time: player.time, duration: player.duration }
    saveRef.current = save
  })

  // A new video starts a new save cadence.
  useEffect(() => {
    lastSaved.current = null
  }, [videoId])

  // While playing: first write at once (it records the visit), then whenever the floor allows.
  useEffect(() => {
    if (!isPlayer || !player.playing) return
    saveRef.current("tick")
    const id = setInterval(() => saveRef.current("tick"), TICK_MS)
    return () => clearInterval(id)
  }, [isPlayer, player.playing, videoId])

  // Pause (or the end): playing went from true to false.
  const wasPlaying = useRef(false)
  useEffect(() => {
    if (wasPlaying.current && !player.playing) saveRef.current("pause")
    wasPlaying.current = player.playing
  }, [player.playing])

  // Seek: the controls and chapters go through `seek`, which reports the target.
  const seekAt = player.lastSeek?.at
  useEffect(() => {
    if (player.lastSeek) saveRef.current("seek", player.lastSeek.to)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `at` is the event; the object is rebuilt each seek
  }, [seekAt])

  // Tab hidden, page closing, or leaving the route.
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") saveRef.current("hidden")
    }
    const onPageHide = () => saveRef.current("unload")
    document.addEventListener("visibilitychange", onHidden)
    window.addEventListener("pagehide", onPageHide)
    return () => {
      document.removeEventListener("visibilitychange", onHidden)
      window.removeEventListener("pagehide", onPageHide)
      saveRef.current("unload")
    }
  }, [videoId])

  // The position to resume from is decided once per video, from the first answer:
  // our own writes refresh the item and must not raise the notice mid-watch.
  const [resume, setResume] = useState<number | null>(null)
  const decided = useRef<string | null>(null)
  useEffect(() => {
    setResume(null)
    decided.current = null
  }, [videoId])
  useEffect(() => {
    if (!isPlayer || !item.isSuccess || decided.current === videoId) return
    decided.current = videoId
    setResume(resumeFrom(item.data.entry, latest.current.duration))
  }, [isPlayer, item.isSuccess, item.data, videoId])

  const applied = useRef<string | null>(null)
  useEffect(() => {
    if (resume === null || !player.ready || applied.current === videoId) return
    applied.current = videoId
    player.seek(resume)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `seek` is stable; applying once per video is the point
  }, [resume, player.ready, videoId])

  // Device history: a visit, once per video, for visitors without a player.
  const snapshot = options.deviceSnapshot
  const deviceDone = useRef<string | null>(null)
  useEffect(() => {
    if (kind === "player" || !snapshot || !videoId || deviceDone.current === videoId) return
    deviceDone.current = videoId
    recordDevice("youtube", { ...snapshot, id: videoId })
  }, [kind, snapshot, videoId])

  const startOver = useCallback(() => {
    player.seek(0)
    setResume(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `seek` is stable
  }, [])

  return { resume, startOver }
}
