/**
 * One-time move of the device history into the account (plan D-49), as pure
 * steps plus one orchestrator whose effects are injected, so the rules are
 * tested without React or a network:
 * - at most one attempt per session (the flag is set before the first request);
 * - entries of a key are merged by item, newest visit wins, and sent in chunks
 *   of 100 with `watchedAt` clamped into the past;
 * - a key is removed only after every chunk was answered with `paused: false`;
 *   a paused answer or an error keeps it for a later session.
 */

import type { DeviceEntry } from "./deviceHistory"
import type { MediaProvider } from "./mediaKeys"

export const IMPORT_CHUNK_SIZE = 100
export const IMPORT_FLAG_KEY = "mew-history-import"

/** Body item of POST /media/history/import (ImportHistoryItemDto with plain strings). */
export interface ImportItem {
  provider: MediaProvider
  itemKind: DeviceEntry["itemKind"]
  itemId: string
  watchedAt: string
}

export interface ImportAnswer {
  imported: number
  skipped: number
  paused: boolean
}

/** ISO time of a visit, never in the future and never missing: an unknown time reads as now. */
export function clampWatchedAt(ms: number, now: number): string {
  const valid = Number.isFinite(ms) && ms > 0
  return new Date(valid ? Math.min(ms, now) : now).toISOString()
}

/** One entry per item, the newest visit kept, newest first. */
export function mergeNewest(entries: DeviceEntry[]): DeviceEntry[] {
  const best = new Map<string, DeviceEntry>()
  for (const entry of entries) {
    const key = `${entry.provider}:${entry.itemKind}:${entry.itemId}`
    const seen = best.get(key)
    if (!seen || entry.watchedAt > seen.watchedAt) best.set(key, entry)
  }
  return Array.from(best.values()).sort((a, b) => b.watchedAt - a.watchedAt)
}

export function chunk<T>(items: T[], size = IMPORT_CHUNK_SIZE): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

export function toImportItems(entries: DeviceEntry[], now: number): ImportItem[] {
  return mergeNewest(entries).map((e) => ({
    provider: e.provider,
    itemKind: e.itemKind,
    itemId: e.itemId,
    watchedAt: clampWatchedAt(e.watchedAt, now),
  }))
}

/** What to do with a local key once its chunks were sent: only an answer with `paused: false` lets it go. */
export function keyRemovalDecision(answer: { paused: boolean } | null): "remove" | "keep" {
  return answer !== null && answer.paused === false ? "remove" : "keep"
}

export type ImportOutcome =
  | { status: "skipped" }
  | { status: "nothing" }
  | { status: "done"; imported: number }
  | { status: "kept"; imported: number; reason: "paused" | "error" }

export interface ImportDeps {
  read: (provider: MediaProvider) => DeviceEntry[]
  post: (items: ImportItem[]) => Promise<ImportAnswer>
  removeKey: (provider: MediaProvider) => void
  flag: { isSet: () => boolean; set: () => void }
  now: () => number
}

export async function runHistoryImport(deps: ImportDeps): Promise<ImportOutcome> {
  if (deps.flag.isSet()) return { status: "skipped" }
  deps.flag.set()

  const now = deps.now()
  let imported = 0
  let kept: "paused" | "error" | null = null
  let sent = false

  for (const provider of ["youtube", "twitch"] as const) {
    const items = toImportItems(deps.read(provider), now)
    if (items.length === 0) continue
    sent = true
    let last: ImportAnswer | null = null
    try {
      for (const part of chunk(items)) {
        last = await deps.post(part)
        imported += last.imported
        if (last.paused) break
      }
    } catch {
      last = null
    }
    if (keyRemovalDecision(last) === "remove") {
      deps.removeKey(provider)
    } else {
      kept = last === null ? "error" : "paused"
      break
    }
  }

  if (kept) return { status: "kept", imported, reason: kept }
  return sent ? { status: "done", imported } : { status: "nothing" }
}
