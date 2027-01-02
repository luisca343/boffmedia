import { useEffect, useState } from "react"
import { toPlan, type Plan } from "@/components/smartrotom/vial"
import { roadNetwork, type RoadView } from "@/services/mcef/mcefApi"

export type Roads = { view: RoadView; plan: Plan } | null

/** The public road network, read once. Without it the offers still work, with no map. */
export function useRoads(): Roads {
  const [roads, setRoads] = useState<Roads>(null)
  useEffect(() => {
    let alive = true
    void roadNetwork().then((res) => {
      if (alive && !res.error && res.data) setRoads({ view: res.data, plan: toPlan(res.data) })
    })
    return () => {
      alive = false
    }
  }, [])
  return roads
}
