import type { Network, Road, RoadCategory, RoadOwner, Segment } from "../../_types/viaria"

/** Roads limits: a code of up to ten characters and a name of up to thirty-two (decision 7). */
export const ROAD_CODE_MAX = 10
export const ROAD_NAME_MAX = 32
/** Requested speed range of the sample form. It is a parameter of the form, checked against the real contract before fixing it. */
export const ROAD_SPEED_MIN = 5
export const ROAD_SPEED_MAX = 130

export const ROAD_CATEGORIES: readonly RoadCategory[] = ["referencia", "autopista", "nacional", "comarcal", "rural", "urbana"]
export const ROAD_OWNERS: readonly RoadOwner[] = ["teras", "municipio", "concesion"]

export function normalizeRoadCode(code: string): string {
  return code.trim().toUpperCase()
}

export interface RoadDraft {
  code: string
  name: string
  category: RoadCategory
  owner: RoadOwner
  /** Text field: empty means no requested speed. */
  speed: string
}

export interface RoadDraftErrors {
  code?: "required" | "tooLong" | "duplicate"
  name?: "required" | "tooLong"
  speed?: "range"
}

/** Checks a road before it is saved. The code is unique across the network after normalisation. */
export function validateRoadDraft(d: RoadDraft, roads: readonly Road[], editingId: string | null): RoadDraftErrors {
  const errors: RoadDraftErrors = {}
  const code = normalizeRoadCode(d.code)
  if (!code) errors.code = "required"
  else if (code.length > ROAD_CODE_MAX) errors.code = "tooLong"
  else if (roads.some((r) => r.code === code && r.id !== editingId)) errors.code = "duplicate"
  const name = d.name.trim()
  if (!name) errors.name = "required"
  else if (name.length > ROAD_NAME_MAX) errors.name = "tooLong"
  if (d.speed.trim() !== "") {
    const v = Number(d.speed)
    if (!Number.isInteger(v) || v < ROAD_SPEED_MIN || v > ROAD_SPEED_MAX) errors.speed = "range"
  }
  return errors
}

export function hasRoadErrors(e: RoadDraftErrors): boolean {
  return Boolean(e.code || e.name || e.speed)
}

export function roadFromDraft(d: RoadDraft, id: string): Road {
  return {
    id,
    code: normalizeRoadCode(d.code),
    name: d.name.trim(),
    category: d.category,
    owner: d.owner,
    requestedSpeed: d.speed.trim() === "" ? null : Number(d.speed),
  }
}

/** Segments that belong to a road, in the order the file lists them. */
export function segmentsOfRoad(net: Network, roadId: string): Segment[] {
  return net.segments.filter((s) => s.roadId === roadId)
}

export interface RoadTotals {
  count: number
  length: number
  /** Segments that currently have at least one closing cause. */
  closed: number
}

/** Totals for the catalogue file. Counts are derived, never typed by hand. */
export function roadTotals(net: Network, roadId: string, isClosedSegment: (segmentId: string) => boolean): RoadTotals {
  const segs = segmentsOfRoad(net, roadId)
  return {
    count: segs.length,
    length: segs.reduce((sum, s) => sum + s.length, 0),
    closed: segs.filter((s) => isClosedSegment(s.id)).length,
  }
}
