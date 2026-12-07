/**
 * Typed fetch for MewTube and MewTwitch (plan D-06 + D-07).
 *
 * Both proxy routes answer failures with one body:
 *   { error: { source, code, status, endpoint } }
 * `fetchSource` reads it and throws a `MediaSourceError`, so the UI can tell
 * an error from an empty result by status and code, never by an empty array.
 * Pure: no React, no DOM beyond `navigator.onLine`.
 */

export type MediaSource = "youtube" | "twitch"

export type MediaSourceCode =
  | "bad_request"
  | "not_configured"
  | "upstream_unavailable"
  | "rate_limited"
  | "upstream_error"
  | "quota_exceeded"
  | "comments_disabled"
  | "not_found"
  | "offline"
  | "network"

const KNOWN_CODES: ReadonlySet<string> = new Set<MediaSourceCode>([
  "bad_request",
  "not_configured",
  "upstream_unavailable",
  "rate_limited",
  "upstream_error",
  "quota_exceeded",
  "comments_disabled",
  "not_found",
  "offline",
  "network",
])

export class MediaSourceError extends Error {
  readonly source: MediaSource
  readonly code: MediaSourceCode
  /** HTTP status of the proxy answer; 0 when no answer arrived (offline, network). */
  readonly status: number
  /** Resource or Helix endpoint that failed, e.g. "streams" or "search". */
  readonly endpoint: string

  constructor(source: MediaSource, code: MediaSourceCode, status: number, endpoint: string) {
    super(`${source} ${code} (${status}) ${endpoint}`.trim())
    this.name = "MediaSourceError"
    this.source = source
    this.code = code
    this.status = status
    this.endpoint = endpoint
  }
}

export function isMediaSourceError(e: unknown): e is MediaSourceError {
  return e instanceof MediaSourceError
}

/** Which proxy a URL belongs to; anything that is not the twitch route is youtube. */
export function sourceOfUrl(url: string): MediaSource {
  return url.includes("/api/twitch") ? "twitch" : "youtube"
}

/** The endpoint name a URL asks for (`endpoint=` for Helix, `resource=` for YouTube). */
export function endpointOfUrl(url: string): string {
  const query = url.split("?")[1] ?? ""
  const sp = new URLSearchParams(query.split("#")[0])
  return sp.get("endpoint") ?? sp.get("resource") ?? ""
}

function codeFromStatus(status: number): MediaSourceCode {
  if (status === 400) return "bad_request"
  if (status === 404) return "not_found"
  if (status === 429) return "rate_limited"
  if (status === 503) return "upstream_unavailable"
  return "upstream_error"
}

function isOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false
}

/** Turns a non-2xx response into the typed error, reading the shared body when present. */
async function errorFromResponse(res: Response, url: string): Promise<MediaSourceError> {
  let source = sourceOfUrl(url)
  let endpoint = endpointOfUrl(url)
  let code = codeFromStatus(res.status)
  try {
    const body: unknown = await res.json()
    const err = (body as { error?: unknown } | null)?.error
    if (err && typeof err === "object") {
      const e = err as Record<string, unknown>
      if (e.source === "youtube" || e.source === "twitch") source = e.source
      if (typeof e.code === "string" && KNOWN_CODES.has(e.code)) code = e.code as MediaSourceCode
      if (typeof e.endpoint === "string" && e.endpoint) endpoint = e.endpoint
    }
  } catch {
    // body was not JSON: the status alone decides the code
  }
  return new MediaSourceError(source, code, res.status, endpoint)
}

/**
 * GET a proxy route and parse the JSON, or throw a `MediaSourceError`.
 * A rejected fetch becomes `offline` when the browser reports no connection,
 * `network` otherwise.
 */
export async function fetchSource<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause
    throw new MediaSourceError(sourceOfUrl(url), isOnline() ? "network" : "offline", 0, endpointOfUrl(url))
  }
  if (!res.ok) throw await errorFromResponse(res, url)
  try {
    return (await res.json()) as T
  } catch {
    throw new MediaSourceError(sourceOfUrl(url), "upstream_error", res.status, endpointOfUrl(url))
  }
}
