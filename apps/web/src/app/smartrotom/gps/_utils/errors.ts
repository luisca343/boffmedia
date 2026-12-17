import type { RoadFailureCode } from "@/services/mcef/mcefApi"

/** Message keys under the `gps` namespace. The copy lives in the locale files. */
export type GpsErrorKey =
  | "errors.phoneClosed"
  | "errors.noClient"
  | "errors.noNetwork"
  | "errors.staleNetwork"
  | "errors.offRoad"
  | "errors.unreachable"
  | "errors.noAccess"
  | "errors.stalePreview"
  | "errors.unknownVehicle"
  | "errors.notOverworld"
  | "errors.generic"

export function gpsErrorKey(code: RoadFailureCode): GpsErrorKey {
  switch (code) {
    case "phone_closed":
      return "errors.phoneClosed"
    case "no_client":
      return "errors.noClient"
    case "no_network":
      return "errors.noNetwork"
    case "stale_network":
      return "errors.staleNetwork"
    case "off_road":
      return "errors.offRoad"
    case "unreachable":
      return "errors.unreachable"
    case "no_access":
      return "errors.noAccess"
    case "stale_preview":
      return "errors.stalePreview"
    case "unknown_vehicle":
      return "errors.unknownVehicle"
    case "not_overworld":
      return "errors.notOverworld"
    default:
      return "errors.generic"
  }
}

/** The preview no longer matches the world: drop it and ask the player to choose again. */
export function previewIsStale(code: RoadFailureCode): boolean {
  return code === "stale_preview" || code === "stale_network" || code === "unknown_vehicle"
}
