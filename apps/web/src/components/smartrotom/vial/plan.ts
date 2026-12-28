import type { RoadView } from "@/services/mcef/mcefApi"
import { linkCode, roadKind, type RoadKind } from "@/services/mcef/roads/codes"

export { roadKind, type RoadKind }

/** Plan coordinates in blocks: X is east, Z is south, drawn with Z growing downward. */
export type PlanPoint = { x: number; z: number }

export type PlanRoad = { index: number; points: PlanPoint[]; code: string | null; kind: RoadKind | null; shut: boolean }
/** How much a name matters on the map: towns first, then the hamlets («Villa …»), then the places to visit. */
export type PlaceKind = "town" | "hamlet" | "spot"
export type PlanPlace = PlanPoint & { name: string; kind: PlaceKind }
/** A junction with its place in the network, for a map where junctions can be chosen. */
export type PlanNode = PlanPoint & { index: number; roundabout: boolean }
export type Plan = { roads: PlanRoad[]; places: PlanPlace[]; roundabouts: PlanPoint[]; nodes: PlanNode[] }

/** Told from the name, as the world writes it. A name it does not know is a town. */
export function placeKind(name: string): PlaceKind {
  if (/^Villa\b/.test(name)) return "hamlet"
  return /^(Mirador|Bosque|Faro|Cráter)(?=\s|$)/.test(name) ? "spot" : "town"
}

/** Pairs a flattened `path` (x0 z0 x1 z1 …). An odd trailing value is ignored. */
export function pairs(path: readonly number[]): PlanPoint[] {
  const points: PlanPoint[] = []
  for (let i = 0; i + 1 < path.length; i += 2) points.push({ x: path[i], z: path[i + 1] })
  return points
}

/**
 * The public network as the shared map draws it. A link's code comes from its two ends: see `linkCode`.
 * Only advertised, named nodes become places: a hidden crossing is never labelled.
 */
export function toPlan(view: RoadView): Plan {
  return {
    roads: view.links.map((link, index) => {
      const code = linkCode(view, index)
      return { index, points: pairs(link.path), code, kind: roadKind(code), shut: link.closed || link.broken }
    }),
    places: view.nodes
      .filter((n) => n.advertised && n.label.trim() !== "")
      .map((n) => ({ name: n.label.trim(), kind: placeKind(n.label.trim()), x: n.cell.x, z: n.cell.z })),
    roundabouts: view.nodes.filter((n) => n.junctionType === "roundabout").map((n) => ({ x: n.cell.x, z: n.cell.z })),
    nodes: view.nodes.map((n, index) => ({ index, roundabout: n.junctionType === "roundabout", x: n.cell.x, z: n.cell.z })),
  }
}

export const between = (a: PlanPoint, b: PlanPoint) => Math.hypot(a.x - b.x, a.z - b.z)

/** The closest advertised place, or null when none is within reach: a far name would mislead more than help. */
export function placeNear(plan: Plan | null, at: PlanPoint, within = 1500): string | null {
  let best: { name: string; distance: number } | null = null
  for (const place of plan?.places ?? []) {
    const distance = between(place, at)
    if (distance <= within && (!best || distance < best.distance)) best = { name: place.name, distance }
  }
  return best?.name ?? null
}

/** Towns of the Teras world and where they stand. Enough of them in place means the terrain picture is this world's. */
const LANDMARKS: readonly (PlanPoint & { name: string })[] = [
  { name: "Puerto Wingull", x: 189, z: -930 },
  { name: "Doku", x: 2510, z: -1368 },
  { name: "Dento", x: 3876, z: 95 },
  { name: "Akina", x: 5369, z: -126 },
  { name: "Hanakko", x: -234, z: -2539 },
  { name: "Fuji", x: -4029, z: 1848 },
  { name: "Oasis", x: -2350, z: 367 },
  { name: "Aoba", x: 2968, z: 994 },
]

/**
 * The terrain picture belongs to one world. A test world or a new map has other towns, or the same names elsewhere,
 * and there the map draws the roads alone instead of someone else's coastline.
 */
export function isTerasWorld(plan: Plan | null): boolean {
  if (!plan) return false
  const found = LANDMARKS.filter((mark) => plan.places.some((p) => p.name === mark.name && between(p, mark) <= 700))
  return found.length >= 3
}
