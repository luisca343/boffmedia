import type { ActionContext, AuditChange, Network, ViariaResult } from "../../_types/viaria"

/** Next identifier for a prefix, one past the highest numeric suffix in use. Ids never come from list order. */
export function nextId(prefix: string, ids: readonly string[]): string {
  let max = 0
  for (const id of ids) {
    const n = Number(id.startsWith(`${prefix}-`) ? id.slice(prefix.length + 1) : NaN)
    if (Number.isInteger(n) && n > max) max = n
  }
  return `${prefix}-${max + 1}`
}

/**
 * Applies one action: the new state, a version one higher and one audit entry that records the
 * before and after values. Every successful action goes through here, so no change is silent.
 */
export function commit(
  net: Network,
  patch: Partial<Pick<Network, "causes" | "issues" | "works" | "assets">>,
  action: string,
  targetId: string,
  ctx: ActionContext,
  changes: AuditChange[],
): ViariaResult {
  const version = net.version + 1
  const entry = { version, at: ctx.at, actor: ctx.actor, action, targetId, reason: ctx.reason ?? "", changes }
  return { ok: true, network: { ...net, ...patch, version, audit: [...net.audit, entry] } }
}

/** Rejects an action whose caller read an older version: the UI reloads and offers a review. */
export function stale(net: Network, expectedVersion: number | undefined): boolean {
  return expectedVersion !== undefined && expectedVersion !== net.version
}

/** The change list for one field, or none when the value did not move. */
export function diff(field: string, before: string | null, after: string | null): AuditChange[] {
  return before === after ? [] : [{ field, before, after }]
}
