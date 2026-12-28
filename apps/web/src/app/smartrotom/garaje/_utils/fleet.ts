import type { GarageFile, RoadGarage, ServiceVehicle } from "@/services/mcef/mcefApi"
import type { FleetEntry, FleetGroup, FleetState } from "../_types/fleet"
import { toGarageVehicle } from "./vehicle"

const FILE_STATE: Record<GarageFile["state"], FleetState> = { STORED: "stored", RESERVED: "leaving", REVIEW: "review", UNKNOWN: "lost" }

const GROUP: Record<FleetState, FleetGroup> = {
  driving: "street",
  live: "street",
  lastSeen: "street",
  stored: "stored",
  leaving: "stored",
  review: "review",
  lost: "review",
  borrowed: "borrowed",
}

export const GROUPS: readonly FleetGroup[] = ["street", "stored", "review", "borrowed"]

/**
 * Every vehicle the player can act on, once each: the ones in the world, the ones the server keeps on file and the
 * ones lent to them. A file wins over a reading of the same chassis, because a stored vehicle can leave its last
 * position behind. Two files with the same code stay apart: that clash is exactly what a review is about.
 */
export function buildFleet(garage: RoadGarage, service: readonly ServiceVehicle[] = []): FleetEntry[] {
  const files = garage.files ?? []
  const onFile = new Set(files.map((f) => f.code))
  const street: FleetEntry[] = garage.vehicles
    .filter((v) => !v.code || !onFile.has(v.code))
    .map((v) => {
      const vehicle = toGarageVehicle(v)
      return { key: v.code ?? v.ref, code: v.code, model: v.model, state: vehicle.status, group: GROUP[vehicle.status], owned: true, vehicle }
    })
  const seen = new Map<string, number>()
  const kept: FleetEntry[] = files.map((f) => {
    const state = FILE_STATE[f.state] ?? "lost"
    const copy = seen.get(f.code) ?? 0
    seen.set(f.code, copy + 1)
    return { key: copy ? `${f.code}#${copy}` : f.code, code: f.code, model: f.model, state, group: GROUP[state], owned: true, reason: f.reason }
  })
  const known = new Set([...street, ...kept].map((e) => e.code))
  const borrowed: FleetEntry[] = service
    .filter((v) => !v.owner && !known.has(v.code))
    .map((v) => ({ key: v.code, code: v.code, model: v.model, state: "borrowed", group: "borrowed", owned: false }))
  return [...street, ...kept, ...borrowed]
}

export function groupFleet(fleet: readonly FleetEntry[]): { group: FleetGroup; entries: FleetEntry[] }[] {
  return GROUPS.map((group) => ({ group, entries: fleet.filter((e) => e.group === group) })).filter((g) => g.entries.length > 0)
}

/** The session reference the service desk knows a vehicle by. A code two vehicles share names neither. */
export function serviceRefOf(service: readonly ServiceVehicle[], code: string | undefined): string | undefined {
  if (!code) return undefined
  const matches = service.filter((v) => v.code === code)
  return matches.length === 1 ? matches[0].ref : undefined
}
