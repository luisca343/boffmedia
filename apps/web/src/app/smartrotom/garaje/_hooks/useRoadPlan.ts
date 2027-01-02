import { useCallback, useEffect, useState } from "react"
import { usePhoneOpen } from "./usePhoneOpen"
import { usePollWhileVisible } from "@/components/smartrotom/behavior/usePollWhileVisible"
import { toPlan, type Plan, type PlanPoint } from "@/components/smartrotom/vial"
import { readPlayerPosition, roadNetwork, type RoadView } from "@/services/mcef/mcefApi"

const POSITION_MS = 5000

/**
 * The public road network and where the player stands, for the garage maps. Both are extras: without them the garage
 * still works, with bare maps and no «Cerca de». The position is the real one or none, never a placeholder.
 */
export function useRoadPlan(enabled: boolean): { view: RoadView | null; plan: Plan | null; player: PlanPoint | null } {
  const [roads, setRoads] = useState<{ view: RoadView; plan: Plan } | null>(null)
  const [player, setPlayer] = useState<PlanPoint | null>(null)

  const locate = useCallback(async () => {
    const res = await readPlayerPosition()
    const here = !res.error && res.data?.dimension === "minecraft:overworld" ? { x: Math.round(res.data.x), z: Math.round(res.data.z) } : null
    setPlayer((old) => (old && here && old.x === here.x && old.z === here.z ? old : here))
  }, [])

  useEffect(() => {
    if (!enabled) return
    let alive = true
    void roadNetwork().then((res) => {
      if (alive && !res.error && res.data) setRoads({ view: res.data, plan: toPlan(res.data) })
    })
    void locate()
    return () => {
      alive = false
    }
  }, [enabled, locate])

  usePhoneOpen(enabled, locate)
  usePollWhileVisible(() => void locate(), POSITION_MS, enabled)
  return { view: roads?.view ?? null, plan: roads?.plan ?? null, player }
}
