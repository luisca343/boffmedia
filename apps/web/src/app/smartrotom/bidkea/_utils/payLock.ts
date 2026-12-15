/** The slice of the Web Locks API a payment needs (navigator.locks). */
export interface PayLocks {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>
}

/**
 * Runs one payment press under a lock shared by every tab of this player (Web Locks), so two tabs
 * never read the stored cesta and key, decide, and pay at the same moment (review W-M1): the second
 * press waits for the first to finish, then reads what it left. The lock is per player, for the
 * cesta and the gift alike, and the browser releases it if the tab closes. Without Web Locks the
 * press runs unlocked; the read-and-compare at the press still catches every change that landed.
 */
export function withPayLock<T>(
  uuid: string,
  run: () => Promise<T>,
  locks: PayLocks | undefined = typeof navigator === "undefined" ? undefined : (navigator.locks as PayLocks | undefined),
): Promise<T> {
  if (!locks) return run()
  return locks.request(`bidkea.pay.${uuid}`, run)
}
