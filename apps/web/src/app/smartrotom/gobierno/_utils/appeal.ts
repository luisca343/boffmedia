// «En apelación» is never stored: the server leaves a fine `pending` while its appeal is open and
// the web derives the status from the appeal (plan D-overdue). One place, so Mis trámites, the
// Bandeja and the case views all read the same fine the same way. No React, no copy.

/** Appeal statuses that still wait for a decision. `upheld` and `overturned` are final. */
const OPEN_APPEAL = new Set(["pending", "reviewing"])

export const isAppealOpen = (status: string | null | undefined): boolean => !!status && OPEN_APPEAL.has(status)

/**
 * What a fine reads, given the status of its appeal (if any). Only an unpaid fine can be under
 * appeal: a paid one keeps `paid` (its appeal is followed on its own row), an upheld appeal puts
 * the fine back to `pending`, and a voided one stays `cancelled`.
 */
export function fineStatus(status: string, appealStatus?: string | null): string {
  return status === "pending" && isAppealOpen(appealStatus) ? "appealed" : status
}

/** The same fine with its derived status. A fine already marked `appealed` stays so. */
export function withFineStatus<T extends { status: string }>(fine: T, appealStatus?: string | null): T {
  const status = fineStatus(fine.status, appealStatus)
  return status === fine.status ? fine : { ...fine, status }
}
