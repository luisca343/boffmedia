"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { getMcUserData, readSpawns } from "@/services/mcef/mcefApi"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { getSpawnsPlaceholder } from "@/services/mcef/mcefPlaceholders"
import type { PossibleSpawn } from "../_components/PossibleSpawns"

export const SPAWN_REFRESH_MS = 30_000

/** `sample` = the static placeholder list (every spawn at 5 %), never live data. */
export type SpawnFeed = { state: "loading" } | { state: "ready"; spawns: PossibleSpawn[]; sample: boolean }

const SAMPLE_SPAWNS = getSpawnsPlaceholder as PossibleSpawn[]

export type PlayerSpot = { world: string; x: number; y: number; z: number }

/**
 * Live spawns around the player, read from the game over MCEF every 30 s.
 *
 * - Outside the game there is nothing to read: the placeholder list is shown
 *   (flagged `sample`), loaded once, with no polling.
 * - In the game, a failed refresh after a good one keeps the last live list; a
 *   failure with nothing live to show falls back to the placeholder (flagged
 *   `sample`) and is retried on the next cycle.
 * - `nextAt` is the wall-clock time of the next read, for the countdown ring.
 */
export function useLiveSpawns() {
  const [feed, setFeed] = useState<SpawnFeed>({ state: "loading" })
  const [spot, setSpot] = useState<PlayerSpot | null>(null)
  const [nextAt, setNextAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef<number | null>(null)
  const alive = useRef(true)

  const read = useCallback(async () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    if (!isMinecraft()) {
      setFeed({ state: "ready", spawns: SAMPLE_SPAWNS, sample: true })
      setNextAt(null)
      return
    }
    setBusy(true)
    const [spawns, user] = await Promise.all([readSpawns(), getMcUserData().catch(() => null)])
    if (!alive.current) return
    setBusy(false)
    if (spawns.error || !Array.isArray(spawns.data)) {
      setFeed((prev) => (prev.state === "ready" && !prev.sample ? prev : { state: "ready", spawns: SAMPLE_SPAWNS, sample: true }))
    } else {
      setFeed({ state: "ready", spawns: spawns.data, sample: false })
    }
    const u = user?.data
    if (u && !user?.error && u.world) setSpot({ world: u.world, x: u.x, y: u.y, z: u.z })
    setNextAt(Date.now() + SPAWN_REFRESH_MS)
    timer.current = window.setTimeout(() => void read(), SPAWN_REFRESH_MS)
  }, [])

  useEffect(() => {
    alive.current = true
    void read()
    return () => {
      alive.current = false
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [read])

  return { feed, spot, nextAt, busy, refresh: read }
}

/** Seconds until `nextAt`, ticking once a second. `null` while there is no next read. */
export function useCountdown(nextAt: number | null): number | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (nextAt === null) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [nextAt])
  if (nextAt === null) return null
  return Math.max(0, Math.ceil((nextAt - now) / 1000))
}
