/**
 * One state contract for every MewTube and MewTwitch region (plan D-09).
 * `toRegionState` is pure: the screens read a query, say whether its data is
 * empty, and draw whatever comes back. Empty only ever means a successful
 * answer with no items.
 */

import { ApiError } from "@/services/http/core"
import { isMediaSourceError, type MediaSource, type MediaSourceCode } from "./sourceFetch"

export type RegionErrorInfo = {
  /** "server" = the Boffmedia API (server rails, wall, accounts); the others are the proxies. */
  source: MediaSource | "server" | "unknown"
  code: MediaSourceCode | "unknown"
  status: number
  endpoint: string
  /** The API's machine code (e.g. MEDIA_YOUTUBE_UNAVAILABLE) when source is "server" and it sent one. */
  serverCode?: string
}

export type RegionState =
  | { kind: "loading" }
  | { kind: "ready" }
  | { kind: "empty" }
  | ({ kind: "error"; retry: () => void } & RegionErrorInfo)
  | { kind: "offline"; retry: () => void }

/** Live chat connection (MewTwitch). */
export type ChatState =
  | { kind: "connecting" }
  | { kind: "open" }
  | { kind: "reconnecting"; attempt: number }
  | { kind: "closed" }

/** The slice of a TanStack query this module reads, so it stays testable without React. */
export type QueryLike = {
  status: "pending" | "error" | "success"
  data: unknown
  error: unknown
  refetch: () => unknown
}

function describeError(error: unknown): RegionErrorInfo {
  if (isMediaSourceError(error)) {
    return { source: error.source, code: error.code, status: error.status, endpoint: error.endpoint }
  }
  if (error instanceof ApiError) {
    return { source: "server", code: "unknown", status: error.statusCode, endpoint: "", serverCode: error.code }
  }
  return { source: "unknown", code: "unknown", status: 0, endpoint: "" }
}

/**
 * Rules, in order:
 * 1. Data already on screen stays, even when a background refetch fails.
 * 2. No data and the browser is offline: offline (the query retries by itself on reconnect).
 * 3. A failure with no data: error.
 * 4. Still waiting: loading.
 * 5. A success: empty when the caller says so, else ready.
 */
export function toRegionState(query: QueryLike, isEmpty: boolean, online: boolean): RegionState {
  const retry = () => {
    void query.refetch()
  }
  const hasData = query.data !== undefined && query.data !== null
  if (hasData) return isEmpty ? { kind: "empty" } : { kind: "ready" }
  if (!online) return { kind: "offline", retry }
  if (query.status === "error") return { kind: "error", retry, ...describeError(query.error) }
  if (query.status === "pending") return { kind: "loading" }
  return isEmpty ? { kind: "empty" } : { kind: "ready" }
}

/** Retry rule: one retry on 5xx and network failures, none on 4xx (they will not change). */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false
  if (isMediaSourceError(error)) {
    if (error.status >= 400 && error.status < 500) return false
    return true
  }
  if (error instanceof ApiError) return !(error.statusCode >= 400 && error.statusCode < 500)
  return true
}

/** Shared TanStack options for the media apps' queries. */
export const mediaQueryOptions = {
  networkMode: "online",
  refetchOnReconnect: true,
  retry: shouldRetry,
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
} as const
