import { queryKey } from "./keys"

/** The access map is public and tiny; a minute matches the server cache window. */
export const TOOL_ACCESS_STALE_MS = 60_000

export const toolAccessQueryKey = queryKey("tool-access", "map")

/**
 * Navigation refresh policy: refetch on a pathname change only when the last
 * successful fetch is older than the stale window, so a burst of soft
 * navigations costs at most one request per window.
 */
export function shouldRefreshOnNavigation(
  dataUpdatedAt: number,
  now: number,
  staleMs: number = TOOL_ACCESS_STALE_MS,
): boolean {
  return now - dataUpdatedAt >= staleMs
}
