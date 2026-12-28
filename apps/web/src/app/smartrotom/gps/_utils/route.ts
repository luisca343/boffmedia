import type { RoadGuide, RoadPreview } from "@/services/mcef/mcefApi"
import { travelSeconds } from "@/services/mcef/roads/guide"
import type { TripStep } from "@/services/mcef/roads/trip"
import { between, pairs, type PlanPoint } from "@/components/smartrotom/vial"

/** Indicative speed for the time. A hint, not a promise: the game decides the pace. */
export const INDICATIVE_KMH = 90

/** Whole minutes from one minute on, seconds below it. */
export function travelTime(metres: number): { value: number; unit: "min" | "s" } {
  const seconds = travelSeconds(metres, INDICATIVE_KMH)
  return seconds < 60 ? { value: Math.max(1, seconds), unit: "s" } : { value: Math.round(seconds / 60), unit: "min" }
}

/** The drawn line: the network path, then the on-foot leg to the vehicle. */
export function routeLine(preview: Pick<RoadPreview, "path" | "walk">): PlanPoint[] {
  const line = pairs(preview.path)
  return preview.walk ? [...line, { x: preview.walk.x, z: preview.walk.z }] : line
}

/** Which way the player goes, in map degrees: along the first ten blocks of the way that is left. */
export function headingOf(path: readonly PlanPoint[]): number | undefined {
  const start = path[0]
  const next = path.find((p) => between(start, p) >= 10) ?? path[path.length - 1]
  return next && between(start, next) > 0 ? (Math.atan2(next.z - start.z, next.x - start.x) * 180) / Math.PI : undefined
}

/** The step after the one the sign shows. The sign says how far its own is, so the next one lies clearly beyond. */
export function stepAfter(steps: readonly TripStep[] | null, guide: RoadGuide): TripStep | null {
  if (!steps || guide.maneuver === "arrive" || guide.distance === undefined) return null
  const shown = guide.distance
  return steps.find((s) => s.kind !== "depart" && s.at > shown + 30) ?? null
}
