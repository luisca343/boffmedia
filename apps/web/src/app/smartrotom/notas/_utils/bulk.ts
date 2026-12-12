// D13: bulk actions on selected notes. Sequential (the API is per-note), capped,
// and reporting enough for the "N de M" message.

export const BULK_CAP = 50;

export interface BulkResult<T> {
  /** Items that succeeded. */
  done: T[];
  /** Items that failed (rejected, threw or returned false). */
  failed: T[];
  /** Items left out because the selection exceeded the cap. */
  skipped: T[];
  /** How many were attempted (min(selection, cap)). */
  total: number;
}

export async function runBulk<T>(
  items: readonly T[],
  action: (item: T) => Promise<boolean | void>,
  cap: number = BULK_CAP,
): Promise<BulkResult<T>> {
  const batch = items.slice(0, cap);
  const done: T[] = [];
  const failed: T[] = [];
  for (const item of batch) {
    try {
      const ok = await action(item);
      (ok === false ? failed : done).push(item);
    } catch {
      failed.push(item);
    }
  }
  return { done, failed, skipped: items.slice(cap), total: batch.length };
}
