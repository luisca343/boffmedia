import { toAccessMap } from "@boffmedia/tool-access"
import type { ToolAccessEntry, ToolAccessMap } from "@boffmedia/tool-access"

import {
  isDesktop,
  toolApiBaseUrl,
  toolApiRequest,
  toolDbGet,
  toolDbPut,
} from "../runtime"

// Which tools this viewer may open, as the server's admin switches say. The
// listing is a convenience, never the gate (the API enforces), so every failure
// here degrades toward "keep what we last knew", and only with no memory at all
// toward catalog defaults (`null` snapshot).

type ApiEnvelope<T> = {
  success: boolean
  data?: T
  message?: string
}

const CACHE_NAMESPACE = "launcher"
const CACHE_COLLECTION = "tool-access"
const CACHE_ID = "current"

/** Minimum gap between refreshes triggered by window focus. */
export const TOOL_ACCESS_REFRESH_MS = 30_000

async function request<T>(request: {
  path: string
  auth?: "optional" | "required"
}): Promise<ApiEnvelope<T>> {
  if (isDesktop()) {
    return await toolApiRequest<ApiEnvelope<T>>(request)
  }
  const response = await fetch(`${toolApiBaseUrl()}${request.path}`)
  return (await response.json()) as ApiEnvelope<T>
}

async function readCache(): Promise<ToolAccessMap | null> {
  if (!isDesktop()) return null
  try {
    const value = await toolDbGet(CACHE_NAMESPACE, CACHE_COLLECTION, CACHE_ID)
    if (!value) return null
    const parsed = JSON.parse(value) as unknown
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as ToolAccessMap)
      : null
  } catch {
    return null
  }
}

async function writeCache(map: ToolAccessMap): Promise<void> {
  if (!isDesktop()) return
  try {
    await toolDbPut(CACHE_NAMESPACE, CACHE_COLLECTION, CACHE_ID, JSON.stringify(map))
  } catch {
    // A cache failure must not discard a map that was already fetched online.
  }
}

// --- snapshot store ----------------------------------------------------------

let snapshot: ToolAccessMap | null = null
const listeners = new Set<() => void>()

function publish(next: ToolAccessMap | null): void {
  snapshot = next
  for (const listener of listeners) listener()
}

/** `null` = nothing known yet (catalog defaults apply). */
export function getToolAccessSnapshot(): ToolAccessMap | null {
  return snapshot
}

export function subscribeToolAccess(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// --- loading -----------------------------------------------------------------

let lastAttemptAt = 0
let inFlight: Promise<ToolAccessMap | null> | null = null

/** Publish the cached map immediately, so the first paint is not defaults
 *  while the network answers. Never overwrites a map already in memory. */
export async function primeToolAccessFromCache(): Promise<void> {
  if (snapshot) return
  const cached = await readCache()
  if (cached && !snapshot) publish(cached)
}

/** Network, then cache. A failed fetch never empties a known map. */
export function loadToolAccess(): Promise<ToolAccessMap | null> {
  if (inFlight) return inFlight
  lastAttemptAt = Date.now()
  inFlight = (async () => {
    try {
      const response = await request<ToolAccessEntry[]>({
        path: "/tools/access",
        auth: "optional",
      })
      if (!response.success || !Array.isArray(response.data))
        throw new Error(response.message ?? "tool access request failed")
      const map = toAccessMap(response.data)
      await writeCache(map)
      publish(map)
      return map
    } catch {
      const cached = await readCache()
      if (cached) publish(cached)
      return snapshot
    } finally {
      inFlight = null
    }
  })()
  return inFlight
}

/** Focus-driven refresh: a no-op inside the throttle window. */
export function refreshToolAccess(now: number = Date.now()): Promise<ToolAccessMap | null> {
  if (inFlight) return inFlight
  if (now - lastAttemptAt < TOOL_ACCESS_REFRESH_MS) return Promise.resolve(snapshot)
  return loadToolAccess()
}

/** Test seam: forget everything in memory. */
export function resetToolAccessForTests(): void {
  snapshot = null
  lastAttemptAt = 0
  inFlight = null
  listeners.clear()
}
