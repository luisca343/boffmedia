import { pairs, type PlanPoint } from "@/components/smartrotom/vial"
import type { RoadView } from "@/services/mcef/mcefApi"
import { linkCode } from "@/services/mcef/roads/codes"
import { nearestRoad, splitAt } from "@/services/mcef/roads/guide"
import { shortestRoute } from "@/services/mcef/roads/route"

/** A depot is beside its road. Farther than this, a line from the road would be a guess. */
const BESIDE = 120

export type WorkRoute = { points: PlanPoint[]; metres: number; codes: string[] }

/** Somebody on foot can be far from the road and still be told how long the way is, as in the GPS. */
export const ON_FOOT = 600

/** The way by road between two places, as the map draws it, and the roads it takes in order. Null without a way. */
export function workRoute(view: RoadView | null, from: PlanPoint | null, to: PlanPoint | null, reach = BESIDE): WorkRoute | null {
  if (!view || !from || !to) return null
  const start = nearestRoad(view, from, true)
  if (!start || start.distance > reach) return null
  const first = splitAt(view, start)
  const end = nearestRoad(first.view, to, true)
  if (!end || end.distance > BESIDE) return null
  const { view: net, node } = splitAt(first.view, end)
  const way = shortestRoute(net, first.node, node)
  if (!way) return null
  const points: PlanPoint[] = []
  const codes: string[] = []
  way.links.forEach((index, i) => {
    const link = net.links[index]
    const piece = pairs(link.path)
    points.push(...(link.a === way.nodes[i] ? piece : piece.reverse()))
    // The code comes from the whole network: a cut road has lost one of its ends.
    const middle = piece[Math.floor(piece.length / 2)]
    const whole = index < view.links.length ? index : middle ? nearestRoad(view, middle)?.link : undefined
    const code = whole === undefined ? null : linkCode(view, whole)
    if (code && !codes.includes(code)) codes.push(code)
  })
  return { points, metres: Math.round(way.distance + (reach > BESIDE ? start.distance : 0)), codes }
}
