import type { GarageVehicle, VehicleStatus } from "../_types/vehicle"

/** The wire shape of a contract `Vehicle`, structurally typed so no MCEF import is needed here. */
export type WireVehicle = {
  ref: string
  model: string
  code?: string
  fuel?: number
  damage?: number
  live: boolean
  driving: boolean
  marked: boolean
  pinned: boolean
  x?: number
  z?: number
  distance: number
}

export function statusOf(v: Pick<WireVehicle, "live" | "driving">): VehicleStatus {
  if (v.driving) return "driving"
  return v.live ? "live" : "lastSeen"
}

/** Maps a contract vehicle. Coordinates count only when both are finite numbers. */
export function toGarageVehicle(v: WireVehicle): GarageVehicle {
  const hasPosition = Number.isFinite(v.x) && Number.isFinite(v.z)
  return {
    ref: v.ref,
    model: v.model,
    status: statusOf(v),
    code: v.code,
    fuel: v.live && Number.isFinite(v.fuel) ? v.fuel : undefined,
    damage: v.live && Number.isFinite(v.damage) ? v.damage : undefined,
    marked: v.marked,
    pinned: v.pinned,
    position: hasPosition ? { x: Math.round(v.x as number), z: Math.round(v.z as number) } : undefined,
    distance: Math.max(0, Math.round(v.distance)),
  }
}

/** Two-digit plaza number for the ticket and the rail. Position in the list is display only. */
export function plotLabel(index: number): string {
  return String(index + 1).padStart(2, "0")
}

/** Signed block coordinate for mono labels, e.g. "+12" or "-340". */
export function formatBlock(n: number): string {
  const rounded = Math.round(n)
  return rounded > 0 ? `+${rounded}` : String(rounded)
}
