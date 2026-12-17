import type { RoadPreview } from "@/services/mcef/mcefApi"
import { travelSeconds } from "./format"

/** Indicative speed for the preview's time. A hint, not a promise: the game decides the pace. */
export const INDICATIVE_KMH = 90

export function previewSeconds(distanceBlocks: number): number {
  return travelSeconds(distanceBlocks, INDICATIVE_KMH)
}

/**
 * The drawn line: the network path, then the on-foot leg to the vehicle when the car is off road.
 * Flattened X/Z pairs, origin first.
 */
export function routeLine(preview: Pick<RoadPreview, "path" | "walk">): number[] {
  const line = [...preview.path]
  if (preview.walk) line.push(preview.walk.x, preview.walk.z)
  return line
}

/** Where the trip ends on the map: the walk's end when there is a walk, else the last network point. */
export function destinationPoint(preview: Pick<RoadPreview, "path" | "walk">): { x: number; z: number } | undefined {
  const line = routeLine(preview)
  if (line.length < 2) return undefined
  return { x: line[line.length - 2], z: line[line.length - 1] }
}
