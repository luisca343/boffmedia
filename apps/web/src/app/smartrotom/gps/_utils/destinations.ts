import type { RoadDestination, RoadView } from "@/services/mcef/mcefApi"
import { linkCode } from "@/services/mcef/roads/codes"
import { directDistance } from "@/services/mcef/roads/guide"
import { metresTo } from "@/services/mcef/roads/trip"
import { placeKind, type PlanPoint } from "@/components/smartrotom/vial"

export type DestinationGroup = "vehicle" | "town" | "spot"
export const GROUPS: readonly DestinationGroup[] = ["vehicle", "town", "spot"]

export type Destination = {
  key: string
  group: DestinationGroup
  name: string
  /** Null for a vehicle Garaje handed over before its snapshot arrived. */
  at: PlanPoint | null
  /** The roads that reach the place. */
  codes: string[]
  /** Metres by road from the player, or null when they cannot be known. */
  metres: number | null
  request: RoadDestination
}

export type VehicleRow = { ref: string; model: string; at?: PlanPoint }

const ORDER = "WNRS"

/**
 * The destinations GPS lists. Places come only from the public network and only when it advertises them with a name:
 * a hidden crossing can be drivable, but its name never reaches the list. Vehicles are the holder's own: the one
 * handed over by Garaje and the marked ones. A town with several ways in is one row, the nearest of them.
 */
export function buildDestinations({ network, vehicles, pending, here }: {
  network: RoadView | null
  vehicles: readonly VehicleRow[]
  pending: VehicleRow | null
  here: PlanPoint | null
}): Destination[] {
  const rows = new Map<string, Destination>()

  for (const v of pending ? [pending, ...vehicles] : vehicles) {
    const key = `vehicle:${v.ref}`
    const at = v.at ?? null
    if (rows.get(key)?.at) continue
    rows.set(key, { key, group: "vehicle", name: v.model, at, codes: [], metres: network && here && at ? metresTo(network, here, at) : null, request: { kind: "vehicle", ref: v.ref } })
  }

  network?.nodes.forEach((node, index) => {
    const name = node.label.trim()
    if (!node.advertised || !name) return
    const metres = here ? metresTo(network, here, { node: index }) : null
    const known = rows.get(name)
    if (known && (metres === null || (known.metres !== null && known.metres <= metres))) return
    const codes = new Set(network.links.flatMap((l, i) => (l.a === index || l.b === index ? [linkCode(network, i)] : [])).filter((c) => c !== null))
    rows.set(name, {
      key: `node:${index}`,
      group: placeKind(name) === "spot" ? "spot" : "town",
      name,
      at: node.cell,
      codes: [...codes].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]) || a.localeCompare(b, "es", { numeric: true })),
      metres,
      request: { kind: "node", version: network.version, index },
    })
  })

  // By road when it can be told, then as the crow flies, and by name when nobody knows where the player is.
  const far = (d: Destination) => (here && d.at ? directDistance(here, d.at) : 0)
  return [...rows.values()].sort((a, b) => (a.metres ?? Infinity) - (b.metres ?? Infinity) || far(a) - far(b) || (here ? 0 : a.name.localeCompare(b.name, "es")))
}

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()

/** By name, without minding accents or capitals. */
export function searchDestinations(all: readonly Destination[], query: string): Destination[] {
  const needle = plain(query)
  return needle ? all.filter((d) => plain(d.name).includes(needle)) : [...all]
}
