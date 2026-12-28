import type { Asset, Network, Sign, SignDirection, SignRow } from "../../_types/viaria"
import { withoutCauses } from "./impact"
import { planTrip } from "./network"

/** Destinations on one sign: one to four useful rows, as in the manual highway sign. */
export const SIGN_ROWS_MIN = 1
export const SIGN_ROWS_MAX = 4
export const SIGN_DISTANCE_MAX = 100000
export const SIGN_NAME_MAX = 48

/** The mock-up's order: 0 straight, 1 left, 2 right, 3 exit. Stored by name, never by position. */
export const SIGN_DIRECTION_ORDER: readonly SignDirection[] = ["straight", "left", "right", "exit"]

/** The `dirN` value the cartel image route reads. Exit is «down», as the route has always named it. */
export type CartelParamDirection = "recto" | "left" | "right" | "down"

const CARTEL_PARAM: Record<SignDirection, CartelParamDirection> = { straight: "recto", left: "left", right: "right", exit: "down" }

export function cartelDirection(direction: SignDirection): CartelParamDirection {
  return CARTEL_PARAM[direction]
}

export function signDirectionOf(param: string): SignDirection | null {
  const found = (Object.keys(CARTEL_PARAM) as SignDirection[]).find((d) => CARTEL_PARAM[d] === param)
  return found ?? null
}

/** The row as the editor holds it: text fields, so a half-typed value is representable. */
export interface SignRowDraft {
  destination: string
  distance: string
  direction: SignDirection
}

export interface SignDraft {
  id: string | null
  name: string
  roadCode: string
  rows: SignRowDraft[]
}

export type SignDraftErrors = {
  name?: "required" | "tooLong"
  roadCode?: "required"
  rowCount?: "min" | "max"
  /** Per row index: which field is wrong. */
  rows?: Record<number, { destination?: "required"; distance?: "invalid" }>
}

export function validateSignDraft(d: SignDraft): SignDraftErrors {
  const errors: SignDraftErrors = {}
  if (!d.name.trim()) errors.name = "required"
  else if (d.name.trim().length > SIGN_NAME_MAX) errors.name = "tooLong"
  if (!d.roadCode.trim()) errors.roadCode = "required"
  if (d.rows.length < SIGN_ROWS_MIN) errors.rowCount = "min"
  if (d.rows.length > SIGN_ROWS_MAX) errors.rowCount = "max"
  d.rows.forEach((row, i) => {
    const rowErrors: { destination?: "required"; distance?: "invalid" } = {}
    if (!row.destination.trim()) rowErrors.destination = "required"
    const distance = Number(row.distance)
    if (!Number.isInteger(distance) || distance < 1 || distance > SIGN_DISTANCE_MAX) rowErrors.distance = "invalid"
    if (rowErrors.destination || rowErrors.distance) errors.rows = { ...errors.rows, [i]: rowErrors }
  })
  return errors
}

export function hasSignErrors(e: SignDraftErrors): boolean {
  return Boolean(e.name || e.roadCode || e.rowCount || (e.rows && Object.keys(e.rows).length))
}

/** Converts a valid draft to the stored sign. Call only after `validateSignDraft` passed. */
export function signFromDraft(d: SignDraft, id: string): Sign {
  const rows: SignRow[] = d.rows.map((r) => ({ destination: r.destination.trim(), distance: Number(r.distance), direction: r.direction }))
  return { id, name: d.name.trim(), roadCode: d.roadCode.trim().toUpperCase(), rows, origin: "manual" }
}

/** Inventory items that point at this sign. Withdrawing the sign must show them first. */
export function signLinks(net: Network, signId: string): Asset[] {
  return net.assets.filter((a) => a.signId === signId && a.state !== "removed")
}

/** Items whose sign no longer exists. They stay for inspection and are never silently repointed. */
export function brokenSignRefs(net: Network): Asset[] {
  const known = new Set(net.signs.map((s) => s.id))
  return net.assets.filter((a) => a.signId !== null && !known.has(a.signId))
}

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()

/**
 * Metres from a sign to a place, by the road ahead of whoever reads it. A sign outlives any closure, so today's are
 * left out. Null when the network has no such place or no way on to it.
 */
export function signDistance(net: Network, sign: Pick<Asset, "segmentId" | "at" | "facing">, destination: string): number | null {
  const seg = net.segments.find((s) => s.id === sign.segmentId)
  const name = plain(destination)
  if (!seg || !name) return null
  const [end, left] = sign.facing === "ab" ? [seg.to, 100 - sign.at] : [seg.from, sign.at]
  const open = withoutCauses(net)
  const ways = net.nodes.flatMap((n) => {
    if (!n.advertised || plain(n.name) !== name) return []
    const plan = planTrip(open, end, n.id, { omitSegmentId: seg.id })
    return plan.state === "sameNode" ? [0] : plan.state === "ready" ? [plan.trip.distance] : []
  })
  return ways.length > 0 ? Math.max(1, Math.round((seg.length * left) / 100 + Math.min(...ways))) : null
}

export type SignStage = "saved" | "assigned" | "live"

/**
 * How far a sign has been published: the saved design always; assigned once an inventory item points at it;
 * live only when Roads reports it as the active panel. `live` comes from Roads, never from this file.
 */
export function signStages(net: Network, signId: string, live: ReadonlySet<string>): SignStage[] {
  const stages: SignStage[] = ["saved"]
  if (signLinks(net, signId).length > 0) stages.push("assigned")
  if (live.has(signId)) stages.push("live")
  return stages
}
