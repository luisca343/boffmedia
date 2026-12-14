"use client"

import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { TaxiStatus } from "@boffmedia/shared"
import { rotomAuthedGETOrThrow } from "@/services/boffAPI"
import { getMcUserData } from "@/services/mcef/mcefApi"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import type { Position } from "../_types"
import { taxiKeys } from "./queries"

/** Both sources poll at the same gentle pace: the position only moves while the player plays. */
const POLL_MS = 5000
/** A reading older than this is no longer «en directo»: twelve missed polls, never a blip. */
export const STALE_AFTER_MS = 60_000
/** How often the age of the last reading is re-read, so the lamp ages without a new poll. */
const AGE_TICK_MS = 10_000

/**
 * - `game`: inside Minecraft. The position is the MCEF bridge's.
 * - `browser`: a plain browser, the player is online. The position is the server's.
 * - `offline`: a plain browser and the player is not on the server (or the server cannot say):
 *   there is no position, and the page offers Consulta from a chosen stop.
 */
export type PositionMode = "game" | "browser" | "offline"

export interface LivePosition {
  mode: PositionMode
  /** Where the player stands. Null: not read yet, or offline. */
  origin: Position | null
  /** When the last SUCCESSFUL reading arrived (ms); null before the first one. */
  readAt: number | null
  /** How old that reading is, in ms; null before the first one. */
  ageMs: number | null
  /** The last good reading is older than `STALE_AFTER_MS`. A failed poll keeps the reading, so the lamp ages. */
  stale: boolean
  /** True only when the server says the player is in a dungeon run; null/false otherwise (unknown is not a refusal). */
  inDungeonRun: boolean
}

/**
 * The one place that knows where the player is. In the game the MCEF bridge answers; in a plain
 * browser the bridge answers 0,0 (which would price every stop from the middle of the sea), so
 * the server's own reading, `GET /taxi/me/status`, is used instead — polled only while the tab
 * is visible. The server's reading also carries `inDungeonRun`, which the bridge cannot say, so
 * it is polled in the game too and used for that flag alone.
 */
export function usePosition(uuid?: string): LivePosition {
  const inGame = useIsMinecraft()

  const game = useQuery<Position>({
    queryKey: taxiKeys.position,
    queryFn: async () => {
      const res = await getMcUserData()
      if (res.status !== 200 || !res.data) throw new Error("no player position")
      return { x: Math.floor(res.data.x), z: Math.floor(res.data.z) }
    },
    enabled: inGame,
    refetchInterval: POLL_MS,
    retry: false,
  })

  const status = useQuery<TaxiStatus>({
    queryKey: taxiKeys.status,
    queryFn: () => rotomAuthedGETOrThrow<TaxiStatus>("/taxi/me/status"),
    enabled: Boolean(uuid),
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
    retry: false,
  })

  const readAt = inGame ? (game.data ? game.dataUpdatedAt : null) : status.data ? status.dataUpdatedAt : null

  // Re-read the clock while there is a reading to age.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (readAt == null) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), AGE_TICK_MS)
    return () => clearInterval(id)
  }, [readAt])
  const ageMs = readAt == null ? null : Math.max(0, now - readAt)
  const stale = ageMs != null && ageMs > STALE_AFTER_MS

  const inDungeonRun = status.data?.online === true && status.data.inDungeonRun === true

  if (inGame) {
    return { mode: "game", origin: game.data ?? null, readAt, ageMs, stale, inDungeonRun }
  }

  const data = status.data
  if (data?.online && data.x != null && data.z != null) {
    return { mode: "browser", origin: { x: Math.floor(data.x), z: Math.floor(data.z) }, readAt, ageMs, stale, inDungeonRun }
  }
  // No reading at all and the first one failed: there is no service to offer, only Consulta.
  // While the first reading is still on its way the page waits («Buscándote en el mapa»).
  const waiting = !data && !status.isError
  return { mode: waiting ? "browser" : "offline", origin: null, readAt, ageMs, stale: false, inDungeonRun: false }
}
