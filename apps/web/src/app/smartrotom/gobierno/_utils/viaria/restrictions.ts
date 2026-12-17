import type { RoadCauseDirection, RoadRestrictionEdit } from "@/services/mcef/mcefApi"
import type { Direction } from "../../_types/viaria"

/** Kinds the web adds: a manual closure, the closure of a work, or a confirmed physical cut. Works and cuts carry their source in the reason. */
export type RestrictionAddKind = "manual" | "work" | "cut"

/** Roads limit for the reason of a cause (its own check, ≤ 32 characters, no `§`, no control characters). */
export const REASON_MAX = 32

/** The direction the contract carries: `ab` is from link.a to link.b, the same orientation as the segment. */
export const WIRE_DIRECTION: Record<Direction, RoadCauseDirection> = { both: "both", ab: "AB", ba: "BA" }

export type RestrictionDraftError = "revision" | "key" | "reason" | "reasonTooLong" | "reasonForbidden" | "direction" | "accessDirection" | "causeId"

export type RestrictionBuild<T> = { ok: true; edit: T } | { ok: false; error: RestrictionDraftError }

/** A Roads key names a link (`x,z/cara>x,z/cara`) or an access (`x,z/cara`), which has no `>`. */
export function isAccessKey(key: string): boolean {
  return !key.includes(">")
}

/** Checks a reason before it is sent. Empty after trimming is refused; the rest mirrors Roads. */
export function reasonError(reason: string): "required" | "tooLong" | "forbidden" | null {
  const text = reason.trim()
  if (!text) return "required"
  if (text.length > REASON_MAX) return "tooLong"
  if (text.includes("§") || /[\u0000-\u001F\u007F-\u009F]/.test(text)) return "forbidden"
  return null
}

function checkRevision(expectedRevision: number): RestrictionDraftError | null {
  return Number.isInteger(expectedRevision) && expectedRevision >= 0 ? null : "revision"
}

/** One `restriction.add` op for a manual cause: direction and reason checked, the server assigns the cause id. */
export function buildRestrictionAdd(input: {
  expectedRevision: number
  key: string | null
  direction: Direction
  reason: string
  kind?: RestrictionAddKind
}): RestrictionBuild<Extract<RoadRestrictionEdit, { action: "restriction.add" }>> {
  const revision = checkRevision(input.expectedRevision)
  if (revision) return { ok: false, error: revision }
  if (!input.key) return { ok: false, error: "key" }
  const wire = WIRE_DIRECTION[input.direction]
  if (!wire) return { ok: false, error: "direction" }
  if (isAccessKey(input.key) && wire !== "both") return { ok: false, error: "accessDirection" }
  const reason = reasonError(input.reason)
  if (reason === "required") return { ok: false, error: "reason" }
  if (reason === "tooLong") return { ok: false, error: "reasonTooLong" }
  if (reason === "forbidden") return { ok: false, error: "reasonForbidden" }
  return {
    ok: true,
    edit: {
      action: "restriction.add",
      expectedRevision: input.expectedRevision,
      key: input.key,
      cause: { kind: input.kind ?? "manual", direction: wire, reason: input.reason.trim() },
    },
  }
}

/** One `restriction.remove` op: exactly one cause of one key. Other causes of the same key stay. */
export function buildRestrictionRemove(input: {
  expectedRevision: number
  key: string | null
  causeId: string | null
}): RestrictionBuild<Extract<RoadRestrictionEdit, { action: "restriction.remove" }>> {
  const revision = checkRevision(input.expectedRevision)
  if (revision) return { ok: false, error: revision }
  if (!input.key) return { ok: false, error: "key" }
  if (!input.causeId) return { ok: false, error: "causeId" }
  return { ok: true, edit: { action: "restriction.remove", expectedRevision: input.expectedRevision, key: input.key, causeId: input.causeId } }
}
