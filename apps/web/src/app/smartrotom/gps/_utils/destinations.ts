import type { RoadDestination, RoadView } from "@/services/mcef/mcefApi"
import type { Destination } from "../_types/map"

export type DestinationEntry = Destination & { key: string; request: RoadDestination }

export type VehicleRow = { ref: string; model: string }

/**
 * The destinations GPS lists. Nodes come only from the public network and only when the network
 * advertises them with a label: a hidden crossing can be drivable, but its name never reaches the
 * list. Vehicle rows are private to the holder: the pending destination from Garaje and the marked
 * vehicles from the garage snapshot. Vehicles come first so the player's own cars are at hand.
 */
export function buildDestinations(input: {
  network: Pick<RoadView, "version" | "nodes"> | null
  markedVehicles: readonly VehicleRow[]
  pending: VehicleRow | null
  vehicleMeta: string
}): DestinationEntry[] {
  const entries: DestinationEntry[] = []
  const seen = new Set<string>()

  const vehicles = input.pending ? [input.pending, ...input.markedVehicles] : [...input.markedVehicles]
  for (const v of vehicles) {
    if (seen.has(v.ref)) continue
    seen.add(v.ref)
    entries.push({
      kind: "vehicle",
      id: v.ref,
      name: v.model,
      meta: input.vehicleMeta,
      key: `vehicle:${v.ref}`,
      request: { kind: "vehicle", ref: v.ref },
    })
  }

  if (input.network) {
    const version = input.network.version
    input.network.nodes.forEach((node, index) => {
      if (!node.advertised) return
      const name = node.label.trim()
      if (!name) return
      entries.push({
        kind: "node",
        id: String(index),
        name,
        meta: node.road ? node.road : undefined,
        key: `node:${index}`,
        request: { kind: "node", version, index },
      })
    })
  }

  return entries
}
