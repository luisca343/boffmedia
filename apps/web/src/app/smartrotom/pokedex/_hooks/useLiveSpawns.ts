"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { readSpawns, readUserData } from "@/services/mcef/mcefApi"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { getSpawnsPlaceholder } from "@/services/mcef/mcefPlaceholders"
import type { PossibleSpawn } from "../_components/PossibleSpawns"
import { createSpawnReader, type SpawnReader, type SpawnReaderState } from "../_utils/spawnReader"

export type { SpawnFeed } from "../_utils/spawnReader"

const SAMPLE_SPAWNS = getSpawnsPlaceholder as PossibleSpawn[]

const INITIAL: SpawnReaderState = {
  feed: { state: "loading" },
  lastReadAt: null,
  stale: false,
  lost: false,
  prevKeys: null,
  changedAt: null,
  busy: false,
  place: null,
}

/**
 * Live spawns around the player, through the one framework-free reader (spawnReader.ts):
 * one read every 30 s in the game (the place, from `GET_USER_DATA`, rides the same read), the placeholder once outside it, no overlapping reads.
 * Mount it once, in LiveReadingProvider; screens read the context.
 */
export function useLiveSpawns() {
  const [state, setState] = useState<SpawnReaderState>(INITIAL)
  const reader = useRef<SpawnReader | null>(null)

  useEffect(() => {
    const created = createSpawnReader({
      read: readSpawns,
      readPlace: readUserData,
      inGame: isMinecraft,
      placeholder: SAMPLE_SPAWNS,
      now: Date.now,
      setTimer: (run, ms) => window.setTimeout(run, ms),
      clearTimer: (handle) => window.clearTimeout(handle as number),
      onChange: setState,
    })
    reader.current = created
    created.start()
    return () => {
      created.stop()
      reader.current = null
    }
  }, [])

  const refresh = useCallback(() => reader.current?.refresh() ?? Promise.resolve(), [])

  return useMemo(() => ({ ...state, refresh }), [state, refresh])
}
