import type { RoadLink, RoadNode, RoadView } from "@/services/mcef/mcefApi"
import { shortestRoute, type Itinerary } from "./route"

export type Point = { x: number; z: number }
export type Fix = Point & {
  link: number
  distance: number
  fraction: number
  index: number
}

function project(point: Point, path: number[], link: number): Fix | null {
  let total = 0
  let best: Fix | null = null
  for (let i = 2; i < path.length; i += 2) {
    const x = path[i - 2],
      z = path[i - 1]
    const dx = path[i] - x,
      dz = path[i + 1] - z
    const length = Math.hypot(dx, dz)
    if (!length) continue
    const f = Math.max(0, Math.min(1, ((point.x - x) * dx + (point.z - z) * dz) / (length * length)))
    const px = x + dx * f,
      pz = z + dz * f
    const distance = Math.hypot(point.x - px, point.z - pz)
    if (!best || distance < best.distance)
      best = {
        x: px,
        z: pz,
        link,
        distance,
        index: i,
        fraction: total + length * f,
      }
    total += length
  }
  return best && total > 0 ? { ...best, fraction: best.fraction / total } : null
}

/** The road nearest to a point. A tie goes to an open one; `open` leaves the closed ones out. */
export function nearestRoad(view: RoadView, point: Point, open = false): Fix | null {
  let nearest: Fix | null = null
  for (const [i, edge] of view.links.entries()) {
    if (edge.broken || edge.path.length % 2 !== 0 || (open && edge.closed)) continue
    const fix = project(point, edge.path, i)
    if (
      fix &&
      (!nearest ||
        fix.distance < nearest.distance ||
        (fix.distance === nearest.distance && view.links[nearest.link].closed && !edge.closed))
    )
      nearest = fix
  }
  return nearest
}

/** The network with one link cut at a point of it, and that point as a new last node. */
export function splitAt(view: RoadView, { link, fraction, index, x, z }: Fix): { view: RoadView; node: number } {
  const edge = view.links[link]
  const node = view.nodes.length
  const length = Math.round(edge.length * fraction)
  const links = [...view.links]
  links[link] = { ...edge, b: node, length, path: [...edge.path.slice(0, index), x, z] }
  links.push({ ...edge, a: node, length: edge.length - length, path: [x, z, ...edge.path.slice(index)] })
  return { view: { ...view, nodes: [...view.nodes, { ...view.nodes[edge.a], cell: { x, z } }], links }, node }
}

// Split only the occupied edge. Using the closest junction instead could skip
// a curve or send the driver back along a different parallel road.
export function navigate(view: RoadView, point: Point, destination: number) {
  const nearest = nearestRoad(view, point)
  if (!nearest || !(nearest.distance <= 12)) return { state: "offRoad" } as const
  if (view.links[nearest.link].closed) return { state: "onClosed" } as const
  const { view: split, node: start } = splitAt(view, nearest)
  const route = shortestRoute(split, start, destination)
  if (!route) return { state: "unreachable" } as const
  const next = route.nodes[1]
  return {
    state: "ready",
    distance: route.distance,
    next,
    remaining: split.links[route.links[0]].length,
    turn: maneuver(split, route, 1),
    exit: roundaboutExit(split, route, 1),
    fix: nearest,
  } as const
}

/** Which way a link leaves one of its ends, in radians on the map. */
export function bearing(edge: RoadLink, at: number) {
  const p = edge.path
  const step = edge.a === at ? 2 : -2
  const start = step > 0 ? 0 : p.length - 2
  let dx = 0,
    dz = 0
  for (let i = start + step; i >= 0 && i < p.length; i += step) {
    dx = p[i] - p[start]
    dz = p[i + 1] - p[start + 1]
    if (Math.hypot(dx, dz) >= 10) break
  }
  return dx || dz ? Math.atan2(dz, dx) : null
}

// Without junctionType an older server only told roundabouts apart by the operator's "circle" group.
function roundabout(node: RoadNode) {
  return node.junctionType === undefined ? node.group === "circle" : node.junctionType === "roundabout"
}

const TAU = Math.PI * 2
const positive = (angle: number) => ((angle % TAU) + TAU) % TAU

// Same rule as the in-game GPS: right-hand traffic, so exits are met anticlockwise seen from above.
// Count every physical arm after the entry, closed or cut away from the junction included.
export function roundaboutExit(view: RoadView, route: Itinerary, i: number) {
  if (i <= 0 || i >= route.nodes.length - 1) return null
  const node = route.nodes[i]
  if (!roundabout(view.nodes[node])) return null
  const entry = bearing(view.links[route.links[i - 1]], node)
  const exit = bearing(view.links[route.links[i]], node)
  if (entry === null || exit === null) return null
  const sweep = positive(entry - exit)
  const arms: number[] = []
  view.links.forEach((link, k) => {
    if (k === route.links[i - 1] || (link.a !== node && link.b !== node) || link.path.length < 4) return
    const angle = bearing(link, node)
    if (angle === null) return
    const turn = positive(entry - angle)
    if (turn > 0.18 && turn < sweep - 0.18 && arms.every((arm) => Math.abs(arm - turn) >= 0.18)) arms.push(turn)
  })
  return arms.length + 1
}

export function maneuver(view: RoadView, route: Itinerary, i: number) {
  if (i === route.nodes.length - 1) return "arrive"
  if (roundaboutExit(view, route, i) !== null) return "roundabout"
  const a = bearing(view.links[route.links[i - 1]], route.nodes[i])
  const b = bearing(view.links[route.links[i]], route.nodes[i])
  if (a === null || b === null) return "junction"
  // Minecraft +Z is south, so increasing angles are clockwise.
  const delta = Math.atan2(Math.sin(b - a - Math.PI), Math.cos(b - a - Math.PI))
  if (Math.abs(delta) < Math.PI / 6) return "straight"
  if (Math.abs(delta) > (Math.PI * 5) / 6) return "turnAround"
  return delta > 0 ? "right" : "left"
}

// Hidden junctions reach players without a name. Name the next visible place on the route,
// as the in-game GPS does, and never rebuild the hidden name from another view.
export function placeName(view: RoadView, route: Itinerary, i: number) {
  for (let k = i; k < route.nodes.length; k++) {
    const label = view.nodes[route.nodes[k]].label
    if (label.trim()) return label
  }
  return ""
}

export function directDistance(a: Point, b: Point) {
  return Math.round(Math.hypot(b.x - a.x, b.z - a.z))
}

// Indicative only. World blocks are counted as metres, without stops.
export function travelSeconds(blocks: number, kmh: number) {
  return Math.ceil((blocks * 3.6) / kmh)
}
