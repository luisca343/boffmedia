/**
 * Every action name the domain writes to the audit log. The view turns each one into a localized label through
 * `boletin.viaria.history.actions.<slug>`; a name missing from this list shows the generic label, never a raw key.
 */
export const KNOWN_ACTIONS = [
  "work.schedule",
  "work.active",
  "work.paused",
  "work.finished",
  "work.cancelled",
  "issue.pending",
  "issue.review",
  "issue.resolved",
  "issue.report",
  "issue.cut",
  "cause.add.manual",
  "cause.add.work",
  "cause.add.issue",
  "cause.add.cut",
  "cause.add.legacy",
  "cause.remove.manual",
  "cause.remove.work",
  "cause.remove.issue",
  "cause.remove.cut",
  "cause.remove.legacy",
  "road.create",
  "road.update",
  "segment.road",
  "node.advertised",
  "arm.announce",
  "sign.create",
  "sign.update",
  "sign.withdraw",
  "asset.operational",
  "asset.damaged",
  "asset.missing",
  "asset.removed",
  "asset.create",
  "asset.update",
  "asset.withdraw",
  "road.withdraw",
  "issue.edit",
] as const

export type KnownAction = (typeof KNOWN_ACTIONS)[number]

const KNOWN = new Set<string>(KNOWN_ACTIONS)

/** The message-key slug of an action, or `unknown` when the log holds a name this build does not know. */
export function actionSlug(action: string): string {
  return KNOWN.has(action) ? action.replace(/\./g, "_") : "unknown"
}
