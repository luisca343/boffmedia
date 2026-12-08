"use client"

import { useCallback, useState } from "react"
import { addWaypoint } from "@/services/mcef/mcefApi"

export type WaypointState = "idle" | "pending" | "marked" | "exists" | "failed"

export interface WaypointTarget {
  name: string
  x: number
  y: number
  z: number
  /** The dimension id the giver stands in; the waypoint is created there. */
  world: string
}

/**
 * «Marcar en el minimapa». The mod answers `exists` when a waypoint of that
 * name is already there, so a second press reports it instead of duplicating.
 * Callers render the control only in game and when a location exists.
 */
export function useWaypoint() {
  const [state, setState] = useState<WaypointState>("idle")

  const mark = useCallback(async (target: WaypointTarget) => {
    setState("pending")
    try {
      const result = await addWaypoint({
        name: target.name,
        x: target.x,
        y: target.y,
        z: target.z,
        dimension: target.world,
      })
      setState(!result.success ? "failed" : result.exists ? "exists" : "marked")
    } catch {
      setState("failed")
    }
  }, [])

  const reset = useCallback(() => setState("idle"), [])

  return { state, mark, reset }
}
