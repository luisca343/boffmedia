import type { RoadFailureCode } from "@/services/mcef/mcefApi"

/** Message keys under the `garaje` namespace. The text lives in the locale files, never here. */
export type GarageErrorKey =
  | "errors.phoneClosed"
  | "errors.noClient"
  | "errors.unknownVehicle"
  | "errors.stale"
  | "errors.network"
  | "errors.generic"

/** Maps a stable contract code to its copy. Unknown codes fall back to the generic message. */
export function garageErrorKey(code: RoadFailureCode): GarageErrorKey {
  switch (code) {
    case "phone_closed":
      return "errors.phoneClosed"
    case "no_client":
      return "errors.noClient"
    case "unknown_vehicle":
      return "errors.unknownVehicle"
    case "stale_revision":
      return "errors.stale"
    case "unknown":
      return "errors.network"
    default:
      return "errors.generic"
  }
}

/** A mark sent with an old revision is retried once after a refetch; an unknown ref needs a refetch too. */
export function needsRefetch(code: RoadFailureCode): boolean {
  return code === "stale_revision" || code === "unknown_vehicle"
}
