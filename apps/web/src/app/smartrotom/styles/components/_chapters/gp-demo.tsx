import * as React from "react"
import type { RoadGuide, RoadPreview, RoadView } from "@/services/mcef/mcefApi"
import { shortestRoute } from "@/services/mcef/roads/route"
import { tripSteps } from "@/services/mcef/roads/trip"
import type { GpsState } from "@/app/smartrotom/gps/_hooks/useGps"
import { buildDestinations } from "@/app/smartrotom/gps/_utils/destinations"
import fixture from "@/app/smartrotom/gobierno/_utils/__fixtures__/red-ensayo.json"
import "@/components/smartrotom/vial/vial.css"
import "../../../gps/gps.css"

// Catalogue data for GPS: the red-ensayo fixture, twenty times larger so its distances read like the world's, with a
// road code on some of its nodes. Routes come from the production code; nothing here reads MCEF.
const SCALE = 20
const CODES = ["N-25", "", "W-1", "R-41", "W-1"]
const base = fixture.view as unknown as RoadView

export const GP_VIEW: RoadView = {
  ...base,
  version: "demo",
  nodes: base.nodes.map((n, i) => ({ ...n, cell: { x: n.cell.x * SCALE, z: n.cell.z * SCALE }, code: CODES[i] ?? "" })),
  links: base.links.map((l) => ({ ...l, length: l.length * SCALE, path: l.path.map((v) => v * SCALE) })),
}

const SUR = 0
const MIRADOR = 4
const NODE = GP_VIEW.nodes

/** The X/Z line of the shortest way between two nodes, as Teras would send it. */
function pathBetween(from: number, to: number): { path: number[]; distance: number } {
  const way = shortestRoute(GP_VIEW, from, to)
  const path = [NODE[from].cell.x, NODE[from].cell.z]
  way?.links.forEach((index, i) => {
    const link = GP_VIEW.links[index]
    const points = Array.from({ length: link.path.length / 2 }, (_, k) => [link.path[k * 2], link.path[k * 2 + 1]])
    const ordered = link.a === way.nodes[i] ? points : points.reverse()
    path.push(...ordered.slice(1).flat())
  })
  return { path, distance: way?.distance ?? 0 }
}

export const GP_PREVIEW: RoadPreview = { id: "demo", version: "demo", destination: { kind: "node", label: "Mirador" }, from: "", ...pathBetween(SUR, MIRADOR) }
export const GP_STEPS = tripSteps(GP_VIEW, GP_PREVIEW.path, "Mirador")

/** Half way up the first road, with the roundabout ahead. */
const AHEAD = GP_PREVIEW.path.slice(2)
export const GP_GUIDE: RoadGuide = { state: "ready", maneuver: "roundabout", exit: 1, distance: 387, remaining: GP_PREVIEW.distance - 400, road: "N-25", toward: "Puente" }

const HERE = NODE[SUR].cell
const LUXON = { ref: "demo-luxon", model: "Kyundai Luxon", at: { x: 420, z: -1190 } }
export const GP_DESTINATIONS = buildDestinations({ network: GP_VIEW, vehicles: [LUXON], pending: null, here: HERE })
const GOAL = GP_DESTINATIONS.find((d) => d.name === "Mirador")?.key ?? null

const nothing = async () => {}

/** A session standing still: the catalogue shows screens, it does not drive. */
export const GP_SESSION: GpsState = {
  capability: "ready",
  network: GP_VIEW,
  networkError: null,
  reloadNetwork: nothing,
  here: HERE,
  positionFailed: false,
  destinations: GP_DESTINATIONS,
  selectedKey: null,
  preview: null,
  previewError: null,
  previewing: false,
  choose: nothing,
  clearSelection: () => {},
  starting: false,
  startError: null,
  start: nothing,
  active: null,
  routeError: null,
  stopping: false,
  stop: nothing,
}

export const GP_ROUTE: GpsState = { ...GP_SESSION, selectedKey: GOAL, preview: { key: GOAL ?? "", data: GP_PREVIEW } }
export const GP_CUT: GpsState = { ...GP_SESSION, selectedKey: GOAL, previewError: "unreachable" }

/** A running trip with the sign in one state. */
export function gpTrip(guide: RoadGuide): GpsState {
  return { ...GP_SESSION, active: { active: true, trip: "demo", destination: { kind: "node", label: "Mirador" }, guide, path: AHEAD, target: NODE[MIRADOR].cell } }
}

/** The app's root around loose pieces. The size container would collapse them, so it is switched off here. */
export function GpBench({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`gp-root !h-auto !flex-none !overflow-visible !bg-transparent ![container-type:normal] ${className ?? ""}`}>{children}</div>
}
