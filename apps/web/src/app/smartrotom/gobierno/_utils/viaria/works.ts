import type { ActionContext, Cause, Direction, Network, ViariaResult, Work, WorkState } from "../../_types/viaria"
import { commit, diff, nextId, stale } from "./audit"
import { newCause } from "./causes"

/** The cause this work owns, if it currently has one. Other causes of the segment are never touched. */
const ownCause = (net: Network, workId: string): Cause | undefined => net.causes.find((c) => c.kind === "work" && c.sourceId === workId)

/** Non-terminal: a work in one of these states still belongs to its issue. */
export const isOpenWork = (state: WorkState) => state === "scheduled" || state === "active" || state === "paused"

/**
 * One transition, one committed action: the state changes, the work's own cause is added or removed
 * (never a sibling's), and one audit entry records both. `keep` leaves the cause in place (pause).
 */
function move(
  net: Network,
  workId: string,
  from: WorkState[],
  to: WorkState,
  ctx: ActionContext,
  expectedVersion: number | undefined,
  cause: "add" | "keep" | "remove",
): ViariaResult {
  if (stale(net, expectedVersion)) return { ok: false, error: "stale_version" }
  const work = net.works.find((w) => w.id === workId)
  if (!work) return { ok: false, error: "not_found" }
  if (!from.includes(work.state)) return { ok: false, error: "invalid_transition" }

  const changes = [...diff("state", work.state, to)]
  let causes = net.causes
  const own = ownCause(net, workId)
  if (cause === "add" && work.closes && !own) {
    const added = newCause(net, { segmentId: work.segmentId, kind: "work", direction: "both", reason: work.reason, sourceId: work.id }, ctx.actor)
    if (!added) return { ok: false, error: "not_found" }
    causes = [...causes, added]
    changes.push({ field: "closure", before: null, after: "work" })
  }
  if (cause === "remove" && own) {
    causes = causes.filter((c) => c.id !== own.id)
    changes.push({ field: "closure", before: "work", after: null })
  }
  const works = net.works.map((w) => (w.id === workId ? { ...w, state: to } : w))
  return commit(net, { causes, works }, `work.${to}`, workId, ctx, changes)
}

/** Programada → en curso. Only here does the work's own closure appear, and only its own. */
export const startWork = (net: Network, workId: string, ctx: ActionContext, expectedVersion?: number) =>
  move(net, workId, ["scheduled", "paused"], "active", ctx, expectedVersion, "add")

/** En curso → en pausa. The closure stays: a paused work still closes the segment. */
export const pauseWork = (net: Network, workId: string, ctx: ActionContext, expectedVersion?: number) =>
  move(net, workId, ["active"], "paused", ctx, expectedVersion, "keep")

/** En pausa → en curso. Restores the closure if it were ever missing, so it never doubles. */
export const resumeWork = (net: Network, workId: string, ctx: ActionContext, expectedVersion?: number) =>
  startWork(net, workId, ctx, expectedVersion)

/** En curso → finalizada. Removes only this work's cause; cuts and other closures remain. */
export const finishWork = (net: Network, workId: string, ctx: ActionContext, expectedVersion?: number) =>
  move(net, workId, ["active"], "finished", ctx, expectedVersion, "remove")

/** Programada o en pausa → cancelada. Never from «en curso»: a running work is finished, not cancelled. */
export const cancelWork = (net: Network, workId: string, ctx: ActionContext, expectedVersion?: number) =>
  move(net, workId, ["scheduled", "paused"], "cancelled", ctx, expectedVersion, "remove")

/** The works still attached to an issue, used to block its resolution. */
export function openWorksFor(net: Network, issueId: string): Work[] {
  return net.works.filter((w) => w.issueId === issueId && isOpenWork(w.state))
}

export interface WorkDraft {
  title: string
  segmentId: string
  issueId: string | null
  closes: boolean
  /** Sentido del cierre cuando `closes` es verdadero. Por defecto, ambos sentidos. */
  closureDirection?: Direction
  startDate: string
  endDate: string
  reason: string
}

export type DateWindowError = "startInvalid" | "endInvalid" | "endBeforeStart"

/** A real calendar day in YYYY-MM-DD form. Rejects 2026-02-30, which a bare Date.parse would accept. */
export function isCalendarDay(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

/** The planned interval. Dates are informative: they never start or finish a work by themselves. */
export function validateWindow(start: string, end: string): DateWindowError | null {
  if (!isCalendarDay(start)) return "startInvalid"
  if (!isCalendarDay(end)) return "endInvalid"
  if (end < start) return "endBeforeStart"
  return null
}

/**
 * Files a new work as «programada». The work may be linked to an issue; an issue has at most one open work,
 * so a second repair for the same report is refused instead of silently created.
 */
export function scheduleWork(net: Network, d: WorkDraft, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  if (stale(net, expectedVersion)) return { ok: false, error: "stale_version" }
  if (!d.title.trim() || !d.reason.trim()) return { ok: false, error: "invalid_input" }
  if (validateWindow(d.startDate, d.endDate) !== null) return { ok: false, error: "invalid_input" }
  if (!net.segments.some((s) => s.id === d.segmentId)) return { ok: false, error: "not_found" }
  if (d.issueId !== null) {
    if (!net.issues.some((i) => i.id === d.issueId)) return { ok: false, error: "not_found" }
    if (net.works.some((w) => w.issueId === d.issueId && isOpenWork(w.state))) return { ok: false, error: "invalid_transition" }
  }
  const id = nextId("w", net.works.map((w) => w.id))
  const work: Work = { id, title: d.title.trim(), segmentId: d.segmentId, issueId: d.issueId, closes: d.closes, state: "scheduled", startDate: d.startDate, endDate: d.endDate, reason: d.reason.trim() }
  return commit(net, { works: [...net.works, work] }, "work.schedule", id, ctx, [{ field: "state", before: null, after: "scheduled" }])
}
