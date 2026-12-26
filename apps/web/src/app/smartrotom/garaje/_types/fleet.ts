import type { GarageVehicle } from "./vehicle"

/** Where a vehicle of the player's is, in one word. The first three come from the live reading, the rest from its file. */
export type FleetState = "driving" | "live" | "lastSeen" | "stored" | "leaving" | "review" | "lost" | "borrowed"

/** The headings of the list, in order. */
export type FleetGroup = "street" | "stored" | "review" | "borrowed"

export type FleetEntry = {
  /** The chassis code when the server sends one; otherwise the session reference. Never a list position. */
  key: string
  code?: string
  model: string
  state: FleetState
  group: FleetGroup
  /** False for a vehicle someone lent to the player. */
  owned: boolean
  /** The live reading, when there is one: position, distance, fuel, marks. */
  vehicle?: GarageVehicle
  /** The server's reason for a review, as a code. */
  reason?: string
}

export type GarageTab = "mine" | "catalog" | "history"
/** What the right-hand panel shows for the chosen vehicle. */
export type GaragePanel = "sheet" | "parking" | "tow" | "keys"
