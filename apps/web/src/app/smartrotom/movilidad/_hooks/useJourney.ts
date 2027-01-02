import { useMemo } from "react"
import { useRoadPlan } from "@/app/smartrotom/garaje/_hooks/useRoadPlan"
import type { Job } from "@/app/smartrotom/trabajos/_utils/job"
import { ON_FOOT, workRoute } from "@/app/smartrotom/trabajos/_utils/route"
import { publishedFor, type Published } from "@/app/smartrotom/trabajos/_utils/sites"
import { between } from "@/components/smartrotom/vial"

/** Close enough to load, deliver or park without driving anywhere. */
const HERE = 40

export type Journey = {
  /** Where the GPS can be sent, or null when no published place is beside it. */
  place: Published | null
  /** What is left by road, or null while it cannot be told. */
  metres: number | null
  arrived: boolean
}

/** How far the player is from the next place of their job. It only reads the map while there is a job. */
export function useJourney(job: Job | null): Journey {
  const { view, plan, player } = useRoadPlan(job !== null)
  const site = job?.next.site ?? ""
  const x = job?.next.at?.x
  const z = job?.next.at?.z
  const sea = job?.vehicle === "wailord"
  return useMemo(() => {
    if (!site) return { place: null, metres: null, arrived: false }
    const at = x !== undefined && z !== undefined ? { x, z } : null
    const place = publishedFor(plan, site, at)
    const goal = at ?? place
    // The exact spot is needed to say «you are here»: a town is larger than its sign.
    const arrived = Boolean(at && player && between(at, player) <= HERE)
    return { place, metres: sea || arrived ? null : (workRoute(view, player, goal, ON_FOOT)?.metres ?? null), arrived }
  }, [view, plan, player, site, x, z, sea])
}
