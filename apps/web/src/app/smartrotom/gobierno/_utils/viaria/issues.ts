import { ISSUE_PRIORITIES, type ActionContext, type Issue, type IssuePriority, type IssueState, type Network, type ViariaResult } from "../../_types/viaria"
import { commit, diff, nextId, stale } from "./audit"
import { newCause } from "./causes"
import { isOpenWork } from "./works"

function move(
  net: Network,
  issueId: string,
  from: IssueState[],
  to: IssueState,
  ctx: ActionContext,
  expectedVersion: number | undefined,
): ViariaResult {
  if (stale(net, expectedVersion)) return { ok: false, error: "stale_version" }
  const issue = net.issues.find((i) => i.id === issueId)
  if (!issue) return { ok: false, error: "not_found" }
  if (!from.includes(issue.state)) return { ok: false, error: "invalid_transition" }
  // Resolving needs the linked works finished or cancelled first: a resolved issue never hides an open repair.
  if (to === "resolved" && net.works.some((w) => w.issueId === issueId && isOpenWork(w.state))) {
    return { ok: false, error: "blocked_by_work" }
  }
  const issues = net.issues.map((i) => (i.id === issueId ? { ...i, state: to } : i))
  return commit(net, { issues }, `issue.${to}`, issueId, ctx, diff("state", issue.state, to))
}

/** Pendiente → en revisión. */
export const reviewIssue = (net: Network, id: string, ctx: ActionContext, v?: number) => move(net, id, ["pending"], "review", ctx, v)

/** En revisión → resuelta. Does not repair the road and does not remove a physical cut. */
export const resolveIssue = (net: Network, id: string, ctx: ActionContext, v?: number) => move(net, id, ["review"], "resolved", ctx, v)

/** Resuelta → pendiente: la reapertura vuelve a exigir revisión. */
export const reopenIssue = (net: Network, id: string, ctx: ActionContext, v?: number) => move(net, id, ["resolved"], "pending", ctx, v)

/**
 * Confirms a physical cut: its own `cut` cause on the issue's segment, kept apart from every closure.
 * Confirming twice is refused, so the same anomaly never produces two cuts.
 */
export function confirmCut(net: Network, id: string, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  if (stale(net, expectedVersion)) return { ok: false, error: "stale_version" }
  const issue: Issue | undefined = net.issues.find((i) => i.id === id)
  if (!issue) return { ok: false, error: "not_found" }
  if (issue.cutConfirmed) return { ok: false, error: "invalid_transition" }
  const cause = newCause(net, { segmentId: issue.segmentId, kind: "cut", direction: "both", reason: issue.detail || issue.title, sourceId: issue.id }, ctx.actor)
  if (!cause) return { ok: false, error: "invalid_input" }
  const issues = net.issues.map((i) => (i.id === id ? { ...i, cutConfirmed: true } : i))
  return commit(net, { issues, causes: [...net.causes, cause] }, "issue.cut", id, ctx, [
    { field: "cut", before: "false", after: "true" },
  ])
}

/**
 * The open issue already describing an asset's anomaly, if any. A damaged or missing asset gets at most
 * one active report, so the caller reuses this id instead of opening a second one.
 */
export function openIssueForAsset(net: Network, assetId: string): Issue | null {
  return net.issues.find((i) => i.assetId === assetId && (i.state === "pending" || i.state === "review")) ?? null
}

export interface IssueDraft {
  title: string
  priority: IssuePriority
  segmentId: string
  assetId: string | null
  detail: string
  /** What backs the report: a note or a link. */
  evidence?: string
  /** A physical cut confirmed with the report. It becomes its own cause in the same committed action. */
  cutConfirmed: boolean
}

/**
 * Opens a report («pendiente»). When the draft confirms a physical cut, the cut is created in the same action,
 * so a report never exists half-applied. An asset, when given, must sit on the reported segment.
 */
export function reportIssue(net: Network, d: IssueDraft, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  if (stale(net, expectedVersion)) return { ok: false, error: "stale_version" }
  if (!d.title.trim() || !ISSUE_PRIORITIES.includes(d.priority)) return { ok: false, error: "invalid_input" }
  if (!net.segments.some((s) => s.id === d.segmentId)) return { ok: false, error: "not_found" }
  if (d.assetId !== null) {
    const asset = net.assets.find((a) => a.id === d.assetId)
    if (!asset) return { ok: false, error: "not_found" }
    if (asset.segmentId !== d.segmentId) return { ok: false, error: "invalid_input" }
  }
  const id = nextId("is", net.issues.map((i) => i.id))
  const issue: Issue = { id, title: d.title.trim(), priority: d.priority, segmentId: d.segmentId, assetId: d.assetId, state: "pending", cutConfirmed: d.cutConfirmed, detail: d.detail.trim() }
  const cause = d.cutConfirmed ? newCause(net, { segmentId: d.segmentId, kind: "cut", direction: "both", reason: issue.detail || issue.title, sourceId: id }, ctx.actor) : null
  if (d.cutConfirmed && !cause) return { ok: false, error: "invalid_input" }
  const causes = cause ? [...net.causes, cause] : net.causes
  const changes = [{ field: "state", before: null, after: "pending" }, ...(cause ? [{ field: "cut", before: "false", after: "true" }] : [])]
  return commit(net, { issues: [...net.issues, issue], causes }, "issue.report", id, ctx, changes)
}

/**
 * The report for a damaged or missing asset, created at most once. If an open report already describes it, the
 * refusal says so and the caller shows that report instead of opening another.
 */
export function reportAnomaly(net: Network, assetId: string, text: { title: string; detail: string }, ctx: ActionContext, expectedVersion?: number): ViariaResult {
  const asset = net.assets.find((a) => a.id === assetId)
  if (!asset) return { ok: false, error: "not_found" }
  if (asset.state !== "damaged" && asset.state !== "missing") return { ok: false, error: "invalid_transition" }
  if (openIssueForAsset(net, assetId)) return { ok: false, error: "invalid_transition" }
  return reportIssue(net, { title: text.title, priority: "normal", segmentId: asset.segmentId, assetId, detail: text.detail, cutConfirmed: false }, ctx, expectedVersion)
}
