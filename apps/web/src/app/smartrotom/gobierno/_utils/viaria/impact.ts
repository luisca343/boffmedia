import type { Network, Point, Segment } from "../../_types/viaria"
import { isPassable } from "./causes"
import { planTrip, type Trip } from "./network"

const open = (net: Network, s: Segment) => isPassable(net, s.id, "ab") || isPassable(net, s.id, "ba")

/** Every node that can be reached from one, over the segments that can be driven at least one way. */
function reach(net: Network, from: string, omit: string): Set<string> {
  const seen = new Set([from])
  const queue = [from]
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    for (const s of net.segments) {
      if (s.id === omit || (s.from !== id && s.to !== id) || !open(net, s)) continue
      const next = s.from === id ? s.to : s.from
      if (!seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return seen
}

/**
 * The towns a closure would leave without a road: when it splits the network, the named places on the smaller side.
 * Empty when there is another way round.
 */
export function isolatedBy(net: Network, segmentId: string): string[] {
  const seg = net.segments.find((s) => s.id === segmentId)
  if (!seg) return []
  const a = reach(net, seg.from, segmentId)
  if (a.has(seg.to)) return []
  const places = (side: Set<string>) => net.nodes.filter((n) => side.has(n.id) && n.advertised && n.name.trim()).map((n) => n.name.trim())
  const one = places(a)
  const other = places(reach(net, seg.to, segmentId))
  return [...new Set(one.length < other.length ? one : other)]
}

export interface Impact {
  /** Metres between the two ends today, or null when nobody can cross. */
  now: number | null
  /** The same with this segment shut. */
  shut: number | null
  isolated: string[]
}

/** What closing a segment costs: the way between its ends now and with it shut, and who is left without a road. */
export function closureImpact(net: Network, segmentId: string): Impact {
  const seg = net.segments.find((s) => s.id === segmentId)
  if (!seg) return { now: null, shut: null, isolated: [] }
  const metres = (omit?: string) => {
    const plan = planTrip(net, seg.from, seg.to, { omitSegmentId: omit })
    return plan.state === "ready" ? plan.trip.distance : null
  }
  return { now: metres(), shut: metres(segmentId), isolated: isolatedBy(net, segmentId) }
}

/** The points of a trip, from its first node to its last. */
export function tripLine(net: Network, trip: Pick<Trip, "segmentIds" | "nodeIds">): Point[] {
  const line: Point[] = []
  trip.segmentIds.forEach((id, i) => {
    const seg = net.segments.find((s) => s.id === id)
    if (!seg) return
    const points = seg.from === trip.nodeIds[i] ? seg.samples : [...seg.samples].reverse()
    line.push(...(i === 0 ? points : points.slice(1)))
  })
  return line
}

/** The same network with nothing shut: what a trip would be without the closures and cuts of today. */
export const withoutCauses = (net: Network): Network => ({ ...net, causes: [] })

/** A place along a segment, in percent from its start. */
export function placeOn(seg: Pick<Segment, "samples">, percent: number): Point | null {
  const points = seg.samples
  if (points.length === 0) return null
  const steps = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.z - points[i].z))
  let left = (steps.reduce((a, b) => a + b, 0) * Math.min(100, Math.max(0, percent))) / 100
  for (let i = 0; i < steps.length; i++) {
    if (left <= steps[i] && steps[i] > 0) {
      const f = left / steps[i]
      return { x: points[i].x + (points[i + 1].x - points[i].x) * f, z: points[i].z + (points[i + 1].z - points[i].z) * f }
    }
    left -= steps[i]
  }
  return points[points.length - 1]
}
