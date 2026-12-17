import type { GarageVehicle } from "@/app/smartrotom/garaje/_types/vehicle"

// Catalogue data for Garaje. Plain values only: nothing here reads MCEF or the session.
export const GJ_DEMO_VEHICLES: GarageVehicle[] = [
  { ref: "demo-camaro", model: "Camaro", status: "driving", marked: true, pinned: true, position: { x: 120, z: -48 }, distance: 0 },
  { ref: "demo-hippo", model: "Hippo", status: "live", marked: false, pinned: false, distance: 38 },
  { ref: "demo-escargot", model: "Escargot", status: "lastSeen", marked: true, pinned: false, distance: 412 },
]

export const GJ_DEMO_LAST_SEEN = GJ_DEMO_VEHICLES[2]
export const GJ_DEMO_ACTIVE = GJ_DEMO_VEHICLES[0]
