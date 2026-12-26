import type { RoadLink, RoadNode, RoadView } from "@/services/mcef/mcefApi"
import { maneuver, placeName, roundaboutExit } from "@/services/mcef/roads/guide"
import { shortestRoute, type Itinerary } from "@/services/mcef/roads/route"
import type { Network, Point } from "../../_types/viaria"
import { closingFor, cutsFor } from "./causes"
import { WIRE_DIRECTION } from "./restrictions"

/**
 * Adapts the domain graph to the router's input. Routing is not reimplemented here: `shortestRoute`,
 * `navigate` and the guide functions of Wingull Roads do the work, on a view built from the network.
 *
 * Each link carries its causes with their direction (SL5), so the shared router reads the travel direction.
 * `closed` stays the summary of every cause, both ways, for the views that show a single state.
 */
export interface RoadGraph {
  view: RoadView
  /** Node id at each router index. */
  nodeIds: string[]
  /** Segment id at each link index. */
  segmentIds: string[]
}

export function toRoadView(net: Network): RoadGraph {
  const nodeIds = net.nodes.map((n) => n.id)
  const index = new Map(nodeIds.map((id, i) => [id, i] as const))
  const roadOf = new Map(net.roads.map((r) => [r.id, r] as const))

  const nodes: RoadNode[] = net.nodes.map((n) => ({
    cell: { x: n.at.x, z: n.at.z },
    // A hidden junction carries no name to the driver: the guide then names the next visible place.
    label: n.advertised ? n.name : "",
    group: roadOf.get(n.roadId)?.code ?? "",
    code: n.code,
    road: roadOf.get(n.roadId)?.name ?? "",
    advertised: n.advertised,
    junctionType: n.roundabout ? "roundabout" : "junction",
  }))

  const segmentIds: string[] = []
  const links: RoadLink[] = []
  for (const s of net.segments) {
    const a = index.get(s.from)
    const b = index.get(s.to)
    if (a === undefined || b === undefined) continue
    segmentIds.push(s.id)
    const closed = closingFor(net, s.id, "ab").length > 0 || closingFor(net, s.id, "ba").length > 0
    const broken = cutsFor(net, s.id, "ab").length > 0 || cutsFor(net, s.id, "ba").length > 0
    const causes = net.causes
      .filter((c) => c.segmentId === s.id)
      .map((c) => ({ id: c.id, kind: c.kind, direction: WIRE_DIRECTION[c.direction], reason: c.reason }))
    links.push({ a, b, length: s.length, closed, broken, path: s.samples.flatMap((p: Point) => [p.x, p.z]), causes, via: roadOf.get(s.roadId)?.code ?? "" })
  }

  // Version is the network version, so a router result can be tied to the state it was computed from.
  return { view: { version: `v${net.version}`, nodes, links }, nodeIds, segmentIds }
}

export interface FirstIndication {
  /** One of the guide's maneuvers: straight, left, right, turnAround, roundabout, junction or arrive. */
  maneuver: string
  placeName: string
  /** Blocks to the next junction. */
  distance: number
  roundaboutExit: number | null
}

export interface Trip {
  /** Total blocks. */
  distance: number
  nodeIds: string[]
  segmentIds: string[]
  steps: { nodeId: string; maneuver: string; placeName: string; roundaboutExit: number | null }[]
  first: FirstIndication
}

export type TripPlan = { state: "ready"; trip: Trip } | { state: "noRoute" } | { state: "unknown" } | { state: "sameNode" }

export interface PlanOptions {
  /** Excludes one segment from the search, as the router's `omit` does. */
  omitSegmentId?: string
}

/** Plans the trip between two nodes and reads the same guide the in-game GPS uses. */
export function planTrip(net: Network, fromNodeId: string, toNodeId: string, options: PlanOptions = {}): TripPlan {
  const graph = toRoadView(net)
  const from = graph.nodeIds.indexOf(fromNodeId)
  const to = graph.nodeIds.indexOf(toNodeId)
  if (from < 0 || to < 0) return { state: "unknown" }
  if (from === to) return { state: "sameNode" }
  const omit = options.omitSegmentId ? graph.segmentIds.indexOf(options.omitSegmentId) : -1
  const route: Itinerary | null = shortestRoute(graph.view, from, to, omit)
  if (!route) return { state: "noRoute" }

  const { view } = graph
  const steps = route.nodes.slice(1).map((nodeIndex, k) => {
    const i = k + 1
    return {
      nodeId: graph.nodeIds[nodeIndex],
      maneuver: maneuver(view, route, i),
      placeName: placeName(view, route, i),
      roundaboutExit: roundaboutExit(view, route, i),
    }
  })
  const first: FirstIndication = {
    maneuver: maneuver(view, route, 1),
    placeName: placeName(view, route, 1),
    distance: view.links[route.links[0]].length,
    roundaboutExit: roundaboutExit(view, route, 1),
  }
  return {
    state: "ready",
    trip: {
      distance: route.distance,
      nodeIds: route.nodes.map((i) => graph.nodeIds[i]),
      segmentIds: route.links.map((i) => graph.segmentIds[i]),
      steps,
      first,
    },
  }
}
