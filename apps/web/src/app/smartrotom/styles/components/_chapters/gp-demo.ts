import type { RoadView } from "@/services/mcef/mcefApi"
import { shortestRoute } from "@/services/mcef/roads/route"
import fixture from "@/app/smartrotom/gobierno/_utils/__fixtures__/red-ensayo.json"
import type { Destination, MapLink, MapNode } from "@/app/smartrotom/gps/_types/map"

// Catalogue network: the red-ensayo fixture (open network, cut link, detour, no route). The
// fixture's `states` list flags links as closed or broken; this file applies those flags to the
// view before routing, so the chapter shows exactly what the production code would compute.
export type GpDemoState = "abierta" | "rc-cerrado" | "rc-roto-bd-roto"

type FixtureState = { id: string; closed: number[]; broken: number[] }

export function demoView(stateId: GpDemoState): RoadView {
  const base = fixture.view as unknown as RoadView
  const state = (fixture.states as unknown as FixtureState[]).find((s) => s.id === stateId)
  return {
    ...base,
    links: base.links.map((link, i) => ({
      ...link,
      closed: state?.closed.includes(i) ?? link.closed,
      broken: state?.broken.includes(i) ?? link.broken,
    })),
  }
}

/**
 * The network as the workspace draws it. `nodes` keeps every index (routes and the origin use
 * them); `visible` is what the plan may show: advertised nodes with a name. A hidden crossing is
 * drawn as plain road or not at all, never with a label.
 */
export function demoNetwork(stateId: GpDemoState): { links: MapLink[]; nodes: MapNode[]; visible: MapNode[] } {
  const view = demoView(stateId)
  return {
    links: view.links.map((l) => ({ path: l.path, closed: l.closed, broken: l.broken })),
    nodes: view.nodes.map((n) => ({ x: n.cell.x, z: n.cell.z, label: n.label })),
    visible: view.nodes
      .filter((n) => n.advertised && n.label.trim() !== "")
      .map((n) => ({ x: n.cell.x, z: n.cell.z, label: n.label.trim() })),
  }
}

/** Flattened X/Z path of the shortest route, from `from` to `to`, or null when there is none. */
export function demoRoute(stateId: GpDemoState, from: number, to: number): { path: number[]; distance: number } | null {
  const view = demoView(stateId)
  const itinerary = shortestRoute(view, from, to)
  if (!itinerary) return null
  const start = view.nodes[from].cell
  const path: number[] = [start.x, start.z]
  let current = from
  for (const index of itinerary.links) {
    const link = view.links[index]
    const forward = link.a === current
    const pairs: number[][] = []
    for (let i = 0; i + 1 < link.path.length; i += 2) pairs.push([link.path[i], link.path[i + 1]])
    const ordered = forward ? pairs : pairs.reverse()
    for (const [x, z] of ordered.slice(1)) path.push(x, z)
    current = forward ? link.b : link.a
  }
  return { path, distance: itinerary.distance }
}

/** Node indices of the fixture used as destinations in the catalogue. */
export const GP_DEMO_NODES = { sur: 0, puente: 2, villa: 3, mirador: 4 } as const

/**
 * Destinations for the catalogue: the advertised, named nodes of the fixture (the origin excluded)
 * and the player's own car. A node's meta is its real road from the fixture, or nothing.
 */
export const GP_DEMO_DESTINATIONS: Destination[] = [
  { id: "demo-camaro", name: "Camaro", meta: "Mi vehículo", kind: "vehicle" },
  ...(fixture.view as unknown as RoadView).nodes.flatMap((n, i): Destination[] => {
    const name = n.label.trim()
    if (!n.advertised || name === "" || i === GP_DEMO_NODES.sur) return []
    return [{ id: String(i), name, meta: n.road || undefined, kind: "node" }]
  }),
]
