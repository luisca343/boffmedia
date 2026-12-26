import type { RoadLink, RoadView } from "@/services/mcef/mcefApi"
import { linkCode } from "./codes"
import { bearing, maneuver, nearestRoad, navigate, roundaboutExit, splitAt, type Point } from "./guide"
import type { Itinerary } from "./route"

export type StepKind = "depart" | "straight" | "left" | "right" | "turnAround" | "roundabout" | "arrive"

/** Where the arms of a roundabout leave it, as map bearings in radians. Enough to draw it as it is built. */
export type RoundaboutArms = { entry: number; exit: number; others: number[] }

export type TripStep = {
  kind: StepKind
  /** Metres from the start of the path. */
  at: number
  /** Metres until the next step. */
  run: number
  /** The road taken, when its code is known. */
  code: string | null
  /** The next named place on the way. */
  toward: string
  exit?: number
  arms?: RoundaboutArms
}

type Trail = { view: RoadView; route: Itinerary; codes: (string | null)[] }

const lengthOf = (path: readonly number[]) => {
  let total = 0
  for (let i = 2; i < path.length; i += 2) total += Math.hypot(path[i] - path[i - 2], path[i + 1] - path[i - 1])
  return total
}

/**
 * Finds the path Teras drew (X/Z pairs, player first) on the network it was drawn over. The path runs through the
 * junctions' own cells, so they name the links; the first and last stretch may be part of a link and become one of
 * their own. Null when the path is not on this network: a newer map, for instance.
 */
export function followPath(view: RoadView, path: readonly number[]): Trail | null {
  if (path.length < 4) return null
  const cells = new Map(view.nodes.map((n, i) => [`${n.cell.x},${n.cell.z}`, i]))
  const last = path.length / 2 - 1
  const stops: { point: number; node: number }[] = []
  for (let i = 0; i <= last; i++) {
    const node = cells.get(`${path[i * 2]},${path[i * 2 + 1]}`)
    if (node !== undefined && stops[stops.length - 1]?.node !== node) stops.push({ point: i, node })
  }

  const nodes = [...view.nodes]
  const links: RoadLink[] = [...view.links]
  const route: Itinerary = { distance: 0, nodes: [], links: [] }
  const codes: (string | null)[] = []
  const end = (point: number) => {
    nodes.push({ cell: { x: path[point * 2], z: path[point * 2 + 1] }, label: "", group: "", code: "", road: "", advertised: false, junctionType: "" })
    return nodes.length - 1
  }
  const ride = (index: number, code: string | null, to: number) => {
    route.links.push(index)
    route.nodes.push(to)
    route.distance += links[index].length
    codes.push(code)
  }
  const part = (from: number, to: number, first: number, second: number) => {
    const piece = path.slice(first * 2, second * 2 + 2)
    const middle = Math.floor((first + second) / 2)
    const fix = nearestRoad(view, { x: (path[middle * 2] + path[middle * 2 + 2]) / 2, z: (path[middle * 2 + 1] + path[middle * 2 + 3]) / 2 })
    links.push({ a: from, b: to, length: Math.round(lengthOf(piece)), closed: false, broken: false, path: [...piece] })
    ride(links.length - 1, fix ? linkCode(view, fix.link) : null, to)
  }

  const start = stops[0]
  if (!start) {
    const from = end(0)
    route.nodes.push(from)
    part(from, end(last), 0, last)
    return { view: { ...view, nodes, links }, route, codes }
  }
  if (start.point > 0) {
    const from = end(0)
    route.nodes.push(from)
    part(from, start.node, 0, start.point)
  } else route.nodes.push(start.node)

  for (let k = 1; k < stops.length; k++) {
    const from = stops[k - 1]
    const to = stops[k]
    const next = [path[from.point * 2 + 2], path[from.point * 2 + 3]]
    const options = view.links.flatMap((link, i) => ((link.a === from.node && link.b === to.node) || (link.b === from.node && link.a === to.node) ? [i] : []))
    // Two roads may join the same pair: the one whose second point the path takes is the road.
    const index =
      options.find((i) => {
        const p = view.links[i].path
        return view.links[i].a === from.node ? p[2] === next[0] && p[3] === next[1] : p[p.length - 4] === next[0] && p[p.length - 3] === next[1]
      }) ?? options[0]
    if (index === undefined) return null
    ride(index, linkCode(view, index), to.node)
  }

  const stop = stops[stops.length - 1]
  if (stop.point < last) part(stop.node, end(last), stop.point, last)
  return { view: { ...view, nodes, links }, route, codes }
}

function armsOf(view: RoadView, route: Itinerary, i: number): RoundaboutArms | undefined {
  const node = route.nodes[i]
  const entry = bearing(view.links[route.links[i - 1]], node)
  const exit = bearing(view.links[route.links[i]], node)
  if (entry === null || exit === null) return undefined
  const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) >= 0.18
  const others: number[] = []
  view.links.forEach((link) => {
    if (link.a !== node && link.b !== node) return
    const angle = bearing(link, node)
    if (angle !== null && [entry, exit, ...others].every((other) => apart(angle, other))) others.push(angle)
  })
  return { entry, exit, others }
}

/**
 * The path as a list of steps, with the turns and the exit numbers the in-game sign gives. A junction where the road
 * simply goes on is not a step. Null when the path cannot be followed on this network.
 */
export function tripSteps(view: RoadView, path: readonly number[], destination: string): TripStep[] | null {
  const trail = followPath(view, path)
  if (!trail) return null
  const { view: map, route, codes } = trail
  // Only a place the network advertises: a hidden crossing keeps its name to itself even if a server sent it.
  const toward = (i: number) => {
    const next = route.nodes.slice(i).find((n) => map.nodes[n].advertised && map.nodes[n].label.trim() !== "")
    return next === undefined ? destination : map.nodes[next].label.trim()
  }
  const steps: TripStep[] = [{ kind: "depart", at: 0, run: 0, code: codes[0], toward: toward(1) }]
  let at = 0
  let road = codes[0]
  for (let i = 1; i < route.nodes.length - 1; i++) {
    at += map.links[route.links[i - 1]].length
    const node = route.nodes[i]
    const turn = maneuver(map, route, i)
    const kind: StepKind = turn === "junction" ? "straight" : turn
    const code = codes[i]
    const crossing = view.links.filter((l) => l.a === node || l.b === node).length > 2
    if (kind === "roundabout" || (crossing && (kind !== "straight" || (code !== null && code !== road))))
      steps.push({
        kind,
        at,
        run: 0,
        code,
        toward: toward(i + 1),
        ...(kind === "roundabout" ? { exit: roundaboutExit(map, route, i) ?? undefined, arms: armsOf(map, route, i) } : {}),
      })
    road = code ?? road
  }
  steps.push({ kind: "arrive", at: route.distance, run: 0, code: null, toward: destination })
  steps.forEach((step, i) => (step.run = (steps[i + 1]?.at ?? step.at) - step.at))
  return steps
}

/** The code that carries most of the trip, for «por la W-1». */
export function mainRoad(steps: readonly TripStep[]): string | null {
  const metres = new Map<string, number>()
  for (const step of steps) if (step.code) metres.set(step.code, (metres.get(step.code) ?? 0) + step.run)
  return [...metres].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** How far from a road someone may stand and still be told distances: the middle of a town, not the wilderness. */
const REACH = 600

/**
 * Metres to a junction, or to a point beside a road: by road, plus the walk to the nearest one when the player is not
 * on it. Null without a way or with no road at hand.
 */
export function metresTo(view: RoadView, from: Point, to: { node: number } | Point): number | null {
  const near = nearestRoad(view, from)
  if (!near || near.distance > REACH) return null
  if ("node" in to) {
    const way = navigate(view, near, to.node)
    return way.state === "ready" ? Math.round(way.distance + near.distance) : null
  }
  const fix = nearestRoad(view, to, true)
  if (!fix || fix.distance > 48) return null
  const split = splitAt(view, fix)
  const way = navigate(split.view, near, split.node)
  return way.state === "ready" ? Math.round(way.distance + near.distance) : null
}

export const COMPASS = ["e", "se", "s", "sw", "w", "nw", "n", "ne"] as const
export type Compass = (typeof COMPASS)[number]

/** Which way one point lies from another. North is -Z. */
export function compassTo(from: Point, to: Point): Compass {
  return COMPASS[(Math.round(Math.atan2(to.z - from.z, to.x - from.x) / (Math.PI / 4)) + 8) % 8]
}
