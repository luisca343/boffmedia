import type { RoadGarage, RoadVehicle } from "@/services/mcef/mcefApi"

/**
 * Reconciles a fresh garage read with what is on screen. An unchanged revision keeps the previous
 * object, so a poll that finds nothing new does not re-render the rail.
 */
export function applyGarageRead(previous: RoadGarage | null, next: RoadGarage): RoadGarage {
  if (previous && previous.revision === next.revision && previous.synced === next.synced && previous.truncated === next.truncated) {
    return previous
  }
  return next
}

/**
 * Applies a confirmed mark. The server is the authority: a mark that takes the active marker
 * clears `pinned` on every other vehicle. The revision is the one the server returned.
 */
export function applyMarkResult(
  previous: RoadGarage,
  result: { ref: string; marked: boolean; pinned: boolean; revision: string },
): RoadGarage {
  const vehicles: RoadVehicle[] = previous.vehicles.map((v) => {
    if (v.ref === result.ref) return { ...v, marked: result.marked, pinned: result.pinned }
    return result.pinned && v.pinned ? { ...v, pinned: false } : v
  })
  return { ...previous, revision: result.revision, vehicles }
}
