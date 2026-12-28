/**
 * Presentation model for one vehicle in the garage. Mirrors the contract `Vehicle` (dev83
 * CONTRATO.md) without its wire names: the mapping lives in `_utils/vehicle.ts`, the components
 * only ever see this shape.
 */
export type VehicleStatus = "driving" | "live" | "lastSeen"

export type GarageVehicle = {
  /** Opaque, valid for the current game session only. Never a list position. */
  ref: string
  /** Model name, e.g. "Camaro", "Hippo". Unknown models get the neutral silhouette. */
  model: string
  code?: string
  fuel?: number
  damage?: number
  status: VehicleStatus
  marked: boolean
  /** Active marker of the in-game map. */
  pinned: boolean
  /** Owner only: block coordinates. Absent for anyone else. */
  position?: { x: number; z: number }
  /** Straight-line blocks from the player. */
  distance: number
}
