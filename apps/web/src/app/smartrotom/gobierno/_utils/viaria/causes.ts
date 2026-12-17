import type { ActionContext, Cause, CauseKind, Direction, Network, ViariaResult } from "../../_types/viaria"
import { commit, diff, nextId, stale } from "./audit"

export type TravelDirection = "ab" | "ba"

/** Whether a cause applies to one travel direction. `both` covers either. */
const covers = (cause: Cause, dir: TravelDirection): boolean => cause.direction === "both" || cause.direction === dir

/** Closing causes (everything but a physical cut) that apply to a direction. */
export function closingFor(net: Network, segmentId: string, dir: TravelDirection): Cause[] {
  return net.causes.filter((c) => c.segmentId === segmentId && c.kind !== "cut" && covers(c, dir))
}

/** Physical cuts that apply to a direction. A cut is independent of every closure. */
export function cutsFor(net: Network, segmentId: string, dir: TravelDirection): Cause[] {
  return net.causes.filter((c) => c.segmentId === segmentId && c.kind === "cut" && covers(c, dir))
}

/**
 * A segment is closed while any closing cause remains. Finishing a work removes only its own cause,
 * so a manual closure or a physical cut placed on the same segment keeps it closed.
 */
export function isClosed(net: Network, segmentId: string, dir: TravelDirection): boolean {
  return closingFor(net, segmentId, dir).length > 0
}

/** Passable in a direction only when neither a closure nor a physical cut applies. */
export function isPassable(net: Network, segmentId: string, dir: TravelDirection): boolean {
  return !isClosed(net, segmentId, dir) && cutsFor(net, segmentId, dir).length === 0
}

const CAUSE_PREFIX: Record<CauseKind, string> = { manual: "mc", work: "wc", issue: "ic", cut: "cc", legacy: "lc" }

export interface CauseInput {
  segmentId: string
  kind: CauseKind
  direction: Direction
  reason: string
  sourceId: string | null
}

/**
 * A new cause with its own identifier, or null when it cannot exist (unknown segment, empty reason).
 * Pure: the caller decides whether it becomes part of a committed action.
 */
export function newCause(net: Network, input: CauseInput, actor: string): Cause | null {
  if (!net.segments.some((s) => s.id === input.segmentId)) return null
  if (!input.reason.trim()) return null
  return { id: nextId(CAUSE_PREFIX[input.kind], net.causes.map((c) => c.id)), kind: input.kind, segmentId: input.segmentId, direction: input.direction, reason: input.reason, by: actor, sourceId: input.sourceId }
}

/** Adds one manual, legacy or issue cause as its own committed action. */
export function addCause(net: Network, input: CauseInput, ctx: ActionContext): ViariaResult {
  const cause = newCause(net, input, ctx.actor)
  if (!cause) return { ok: false, error: net.segments.some((s) => s.id === input.segmentId) ? "invalid_input" : "not_found" }
  return commit(net, { causes: [...net.causes, cause] }, `cause.add.${input.kind}`, cause.id, ctx, [
    { field: "cause", before: null, after: `${input.kind}:${input.segmentId}` },
  ])
}

/** Removes exactly one cause by id. Other causes of the same segment remain. */
export function removeCause(net: Network, causeId: string, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  if (stale(net, expectedVersion)) return { ok: false, error: "stale_version" }
  const cause = net.causes.find((c) => c.id === causeId)
  if (!cause) return { ok: false, error: "no_cause" }
  return commit(net, { causes: net.causes.filter((c) => c.id !== causeId) }, `cause.remove.${cause.kind}`, causeId, ctx, [
    ...diff("cause", `${cause.kind}:${cause.segmentId}`, null),
  ])
}

/** The causes that keep a segment closed: opening it requires removing all of them, one by one. */
export function blockingCauses(net: Network, segmentId: string): Cause[] {
  return net.causes.filter((c) => c.segmentId === segmentId)
}

/**
 * The network with one cause removed, for simulation only. It records no audit entry and changes
 * nothing; it is how a reopening is previewed before anyone confirms it.
 */
export function withoutCause(net: Network, causeId: string): Network {
  return { ...net, causes: net.causes.filter((c) => c.id !== causeId) }
}
