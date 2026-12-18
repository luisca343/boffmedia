import type { ContentRow } from "./usePackContent"

type Offer = NonNullable<ContentRow["update"]>
export type Entry = { checkedAt: number; offer?: Offer; status: "checked" | "unavailable" | "failed" | "manual" }
export type Snapshot = { at: number; entries: Record<string, Entry> }
type Result = {
  found: Map<string, ContentRow["update"]>
  manualPaths?: Set<string>
  failedPaths: Set<string>
  unavailablePaths: Set<string>
}

const DAY = 24 * 60 * 60 * 1000

// A manifest revision changes for every edit, including unrelated mods.
// The file and its compatibility constraints determine whether an offer applies.
export function updateKey(row: ContentRow, minecraft: string, loader: string | null) {
  return JSON.stringify([row.path, row.sha512, row.lockId, row.kind, row.projectId,
    row.versionId, minecraft, loader, row.loader])
}

function fresh(entry: Entry, now: number) {
  return entry.checkedAt <= now && now - entry.checkedAt < DAY
}

export function updateFor(entry: Entry | undefined, row: ContentRow, now = Date.now()) {
  if (!entry || !fresh(entry, now) || row.localOnly || row.manual || !row.versionId || !row.projectId) return
  const offer = entry.offer
  if (entry.status === "manual" || !offer || typeof offer.label !== "string" || typeof offer.fileName !== "string" ||
      typeof offer.versionId !== "string" || offer.versionId === row.versionId ||
      (offer.fromLabel !== undefined && typeof offer.fromLabel !== "string")) return
  if (row.kind === "curseforge" ? !/^[1-9]\d*$/.test(offer.versionId) :
    row.kind !== "modrinth" || !/^[a-zA-Z0-9_-]+$/.test(offer.versionId)) return
  return offer
}

export type BaseStatus = "pinned" | "unidentified" | "added" | "unchecked" | "check_failed" |
  "no_baseline" | "update_available" | "manual_download" | "up_to_date"
export type RowStatus = { base: BaseStatus; offer?: Offer; checkFailed?: boolean; error?: unknown }
type StatusContext = { eligible: boolean; locked: boolean; opError?: unknown; now?: number }

// Which rows get a status. A jar the player added by hand gets one in every pack, managed and
// pinned included, so it never looks like a pack file; update checking only covers locked mods
// of a local pack that is not pinned.
export function statusEligible(row: ContentRow, pack: { isLocal: boolean; packPinned: boolean }): boolean {
  if (row.manual) return true
  return pack.isLocal && !pack.packPinned && !!row.lockId && (row.isMod || row.kind === "modrinth")
}

// One answer per row, so the chip, the summary and "Revisar N" cannot disagree.
// Null means the row is not part of update checking (local-only, url, override).
export function rowStatus(row: ContentRow, entry: Entry | undefined, ctx: StatusContext): RowStatus | null {
  if (!ctx.eligible) return null
  const error = ctx.opError ?? undefined
  const withError = (status: RowStatus): RowStatus => error === undefined ? status : { ...status, error }
  if (ctx.locked) return withError({ base: "pinned" })
  if (row.localOnly) return null
  // A jar the player dropped in by hand is not part of the pack, so it cannot be checked.
  if (row.manual) return withError({ base: "added" })
  if (!row.projectId || !row.versionId) return withError({ base: "unidentified" })
  if (row.kind !== "modrinth" && row.kind !== "curseforge") return null
  const now = ctx.now ?? Date.now()
  if (!entry || !fresh(entry, now)) return withError({ base: "unchecked" })
  const offer = updateFor(entry, row, now)
  if (offer) {
    return withError({ base: "update_available", offer, ...(entry.status === "failed" ? { checkFailed: true } : {}) })
  }
  if (entry.status === "failed") return withError({ base: "check_failed" })
  if (entry.status === "manual") return withError({ base: "manual_download" })
  if (entry.status === "unavailable") return withError({ base: "no_baseline" })
  return withError({ base: "up_to_date" })
}

export function summarize(statuses: Iterable<RowStatus | null | undefined>) {
  const out = { checkable: 0, updates: 0, checked: 0, unchecked: 0, manual: 0, pinned: 0,
    unidentified: 0, added: 0, noBaseline: 0, checkFailed: 0, errors: 0 }
  for (const s of statuses) {
    if (!s) continue
    if (s.base === "pinned") out.pinned++
    else if (s.base === "unidentified") out.unidentified++
    else if (s.base === "added") out.added++
    else {
      out.checkable++
      if (s.base === "unchecked") out.unchecked++
      else if (s.base === "no_baseline") out.noBaseline++
      else if (s.base === "update_available") { out.updates++; out.checked++ }
      else if (s.base === "up_to_date") out.checked++
      else if (s.base === "manual_download") out.manual++
    }
    const failed = s.base === "check_failed" || !!s.checkFailed
    if (failed) out.checkFailed++
    if (failed || s.error !== undefined) out.errors++
  }
  return out
}

export function reconcileScan(previous: Snapshot, inventory: ContentRow[], candidates: ContentRow[],
  result: Result, minecraft: string, loader: string | null, now = Date.now()): Snapshot {
  const entries: Snapshot["entries"] = {}
  // Preserve unscanned files (including locked ones), drop deleted or changed files.
  for (const row of inventory) {
    const key = updateKey(row, minecraft, loader)
    const old = previous.entries[key]
    if (old && fresh(old, now)) entries[key] = old
  }
  for (const row of candidates) {
    if (!row.versionId || !row.projectId || row.localOnly || row.manual) continue
    const key = updateKey(row, minecraft, loader)
    const old = entries[key]
    if (result.failedPaths.has(row.path)) {
      // A failure cannot renew the lifetime of a previous offer.
      entries[key] = { checkedAt: old?.checkedAt ?? now, offer: old?.offer, status: "failed" }
    } else if (result.manualPaths?.has(row.path)) {
      // No offer is stored: a later failed check keeps the previous offer, and a restricted
      // file must never come back as something Actualizar todo can apply.
      entries[key] = { checkedAt: now, status: "manual" }
    } else {
      entries[key] = { checkedAt: now, offer: result.found.get(row.path),
        status: result.unavailablePaths.has(row.path) ? "unavailable" : "checked" }
    }
  }
  return { at: now, entries }
}

function createStore(key: string) {
  let snapshot: Snapshot = { at: 0, entries: {} }
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null")
    if (Number.isFinite(saved?.at) && saved.at <= Date.now() && Date.now() - saved.at < DAY &&
        saved.entries && typeof saved.entries === "object") snapshot = saved
  } catch { /* Optional disk cache. */ }

  const listeners = new Set<() => void>()
  function save(next: Snapshot) {
    snapshot = next
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* Still usable in memory. */ }
    listeners.forEach(fn => fn())
  }
  return {
    read: () => snapshot,
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => { listeners.delete(fn) }
    },
    save,
    forget(id: string) {
      if (!snapshot.entries[id]) return
      const entries = { ...snapshot.entries }
      delete entries[id]
      save({ ...snapshot, entries })
    },
  }
}

const stores = new Map<string, ReturnType<typeof createStore>>()

export function packUpdates(slug: string, minecraft: string, loader: string | null) {
  const key = "desktop:updates:v1:" + JSON.stringify([slug, minecraft, loader])
  let store = stores.get(key)
  if (!store) {
    store = createStore(key)
    stores.set(key, store)
  }
  return store
}
