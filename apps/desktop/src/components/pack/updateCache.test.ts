import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { ContentRow } from "./usePackContent"
import { type Entry, packUpdates, reconcileScan, rowStatus, statusEligible, summarize, updateFor, updateKey } from "./updateCache"

const row: ContentRow = {
  path: "mods/a.jar", fileName: "a.jar", name: "A", isMod: true, optional: false, size: 10,
  kind: "modrinth", lockId: "a1", versionId: "a1", projectId: "a", sha512: "a".repeat(128),
  enabled: true, installed: true,
}
const second: ContentRow = {
  ...row, path: "mods/b.jar", kind: "curseforge", projectId: "22", versionId: "101",
  lockId: "sha512:" + "b".repeat(128), sha512: "b".repeat(128),
}
const inventory = [row, second]
const key = (item: ContentRow) => updateKey(item, "1.21.1", "neoforge")
const result = () => ({
  found: new Map(inventory.map((r,i) => [r.path, {
    versionId: i === 0 ? "a2" : "102", label: "2.0", fileName: "new.jar",
  }])),
  failedPaths: new Set<string>(), unavailablePaths: new Set<string>(),
})
const empty = { at: 0, entries: {} }
const initial = () => reconcileScan(empty, inventory, inventory, result(), "1.21.1", "neoforge")

beforeEach(() => {
  const values = new Map<string,string>()
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, value: string) => values.set(k, value),
  })
})
afterEach(() => { vi.unstubAllGlobals() })

it("keeps all other offers through a successful replacement and restart", async () => {
  const store = packUpdates("wingull", "1.21.1", "neoforge")
  store.save(initial())
  store.forget(key(row))
  vi.resetModules()
  const restarted = await import("./updateCache")
  const snapshot = restarted.packUpdates("wingull", "1.21.1", "neoforge").read()
  expect(snapshot.entries[key(row)]).toBeUndefined()
  expect(updateFor(snapshot.entries[key(second)], second)?.versionId).toBe("102")
  expect(restarted.packUpdates("other", "1.21.1", "neoforge").read().entries).toEqual({})
})

it("invalidates changed files, links and compatibility but tolerates metadata and toggle changes", () => {
  const snapshot = initial()
  for (const change of [{sha512:"different"}, {versionId:"v2"}, {projectId:"unrelated"},
    {kind:"curseforge" as const}, {loader:"fabric"}, {path:"mods/other.jar"}]) {
    expect(snapshot.entries[key({...row,...change})]).toBeUndefined()
  }
  expect(snapshot.entries[updateKey(row, "1.20.1", "neoforge")]).toBeUndefined()
  expect(snapshot.entries[updateKey(row, "1.21.1", "forge")]).toBeUndefined()
  expect(snapshot.entries[key({...row,name:"Name",enabled:false})].offer).toBeDefined()
  expect(updateFor(snapshot.entries[key(row)], {...row,localOnly:true})).toBeUndefined()
})

it("keeps locked or failed entries without extending their expiry, clears confirmed current files", () => {
  const previous = initial()
  const check = result()
  check.found.clear()
  check.failedPaths.add(second.path)
  const next = reconcileScan(previous, inventory, inventory, check, "1.21.1", "neoforge", previous.at + 500)
  expect(next.entries[key(row)].offer).toBeUndefined()
  expect(next.entries[key(second)].status).toBe("failed")
  expect(next.entries[key(second)].offer).toEqual(previous.entries[key(second)].offer)
  expect(updateFor(next.entries[key(second)], second, previous.at + 86400000)).toBeUndefined()
  const skipped = reconcileScan(previous, inventory, [row], check, "1.21.1", "neoforge")
  expect(skipped.entries[key(second)]).toEqual(previous.entries[key(second)])
  expect(reconcileScan(skipped, [row], [row], check, "1.21.1", "neoforge").entries[key(second)]).toBeUndefined()
})

const NOW = 1_000_000_000_000
const offer = { versionId: "a2", label: "2.0", fileName: "new.jar" }
const entry = (status: Entry["status"], withOffer = false, checkedAt = NOW): Entry =>
  ({ checkedAt, status, ...(withOffer ? { offer } : {}) })
const ctx = { eligible: true, locked: false, now: NOW }

it("rowStatus precedence table", () => {
  expect(rowStatus(row, entry("checked", true), { ...ctx, locked: true })?.base).toBe("pinned")
  const handAdded: ContentRow = { ...row, kind: "manual", lockId: undefined, manual: true }
  expect(rowStatus(handAdded, entry("checked", true), ctx)?.base).toBe("added")
  expect(rowStatus(handAdded, undefined, ctx)?.base).toBe("added")
  expect(rowStatus({ ...row, localOnly: true }, entry("checked"), { ...ctx, locked: true })?.base).toBe("pinned")
  expect(rowStatus({ ...row, projectId: undefined }, undefined, ctx)?.base).toBe("unidentified")
  expect(rowStatus({ ...row, versionId: undefined }, undefined, ctx)?.base).toBe("unidentified")
  expect(rowStatus(row, undefined, ctx)?.base).toBe("unchecked")
  expect(rowStatus(row, entry("failed"), ctx)?.base).toBe("check_failed")
  expect(rowStatus(row, entry("unavailable"), ctx)?.base).toBe("no_baseline")
  expect(rowStatus(row, entry("checked", true), ctx)?.base).toBe("update_available")
  expect(rowStatus(row, entry("checked"), ctx)?.base).toBe("up_to_date")
  expect(rowStatus({ ...row, localOnly: true }, entry("checked"), ctx)).toBeNull()
  expect(rowStatus(row, entry("checked"), { ...ctx, eligible: false })).toBeNull()
  expect(rowStatus({ ...row, kind: "override" as ContentRow["kind"] }, entry("checked"), ctx)).toBeNull()
  expect(rowStatus({ ...row, kind: "url" as ContentRow["kind"] }, entry("checked"), ctx)).toBeNull()
})

it("a changed sha512, path or versionId reads unchecked", () => {
  const entries = { [key(row)]: entry("checked", true) }
  for (const change of [{ sha512: "different" }, { path: "mods/other.jar" }, { versionId: "v2" }]) {
    const changed = { ...row, ...change }
    expect(rowStatus(changed, entries[key(changed)], ctx)?.base).toBe("unchecked")
  }
})

it("an entry older than 24h reads unchecked", () => {
  const old = entry("checked", true, NOW - 24 * 60 * 60 * 1000 - 1)
  expect(rowStatus(row, old, ctx)?.base).toBe("unchecked")
})

it("summarize partitions checkable rows", () => {
  const list = [
    rowStatus(row, entry("checked"), ctx), rowStatus(row, entry("checked", true), ctx),
    rowStatus(row, undefined, ctx), rowStatus(row, entry("failed"), ctx),
    rowStatus(row, entry("unavailable"), ctx),
    rowStatus(row, entry("checked"), { ...ctx, locked: true }),
    rowStatus({ ...row, projectId: undefined }, undefined, ctx),
    rowStatus({ ...row, kind: "manual", lockId: undefined, manual: true }, undefined, ctx), null,
  ]
  const s = summarize(list)
  expect(s.checkable).toBe(5)
  expect(s.pinned).toBe(1)
  expect(s.unidentified).toBe(1)
  expect(s.added).toBe(1)
  expect(s).toMatchObject({ unchecked: 1, noBaseline: 1, checked: 2, checkFailed: 1, updates: 1 })
})

it("a failed check that keeps an offer is counted once in the partition", () => {
  const s = summarize([rowStatus(row, entry("failed", true), ctx), rowStatus(row, entry("failed"), ctx)])
  expect(s.checkable).toBe(2)
  expect(s.checked).toBe(1)
  expect(s.checkFailed).toBe(2)
  expect(s.updates).toBe(1)
  expect(s).toMatchObject({ unchecked: 0, noBaseline: 0, errors: 2 })
})

it("added rows are excluded from the checkable partition", () => {
  const s = summarize([rowStatus({ ...row, kind: "manual", lockId: undefined, manual: true }, undefined, ctx)])
  expect(s).toMatchObject({ added: 1, checkable: 0, unchecked: 0, unidentified: 0, pinned: 0 })
})

it("Revisar count equals Actualizaciones", () => {
  const entries = [entry("checked", true), entry("failed", true), entry("failed"), entry("checked")]
  const statuses = entries.map(e => rowStatus(row, e, ctx))
  const offered = entries.filter(e => updateFor(e, row, NOW)).length
  expect(summarize(statuses).updates).toBe(offered)
  expect(offered).toBe(2)
  expect(statuses[1]).toMatchObject({ base: "update_available", checkFailed: true })
})

it("errors counts a row once when overlay and check_failed coincide", () => {
  const s = summarize([rowStatus(row, entry("failed"), { ...ctx, opError: { message: "x" } })])
  expect(s.errors).toBe(1)
  expect(s.checkFailed).toBe(1)
})

it("hand-added jars get a status in every pack; update checking stays local-only", () => {
  const handAdded: ContentRow = { ...row, kind: "manual", lockId: undefined, manual: true }
  const local = { isLocal: true, packPinned: false }
  for (const pack of [local, { isLocal: false, packPinned: false }, { isLocal: true, packPinned: true }]) {
    expect(statusEligible(handAdded, pack)).toBe(true)
    expect(rowStatus(handAdded, undefined, { ...ctx, eligible: statusEligible(handAdded, pack) })?.base).toBe("added")
  }
  expect(statusEligible(row, local)).toBe(true)
  expect(statusEligible(row, { isLocal: false, packPinned: false })).toBe(false)
  expect(statusEligible(row, { isLocal: true, packPinned: true })).toBe(false)
  expect(statusEligible({ ...row, lockId: undefined }, local)).toBe(false)
})

it("an error overlay keeps the base status and counts in errors once", () => {
  const withError = { ...ctx, opError: { code: "file_in_use", message: "x" } }
  const status = rowStatus(row, entry("checked", true), withError)
  expect(status).toMatchObject({ base: "update_available", offer })
  expect(status?.error).toEqual(withError.opError)
  const s = summarize([status, rowStatus(row, entry("checked", true), ctx)])
  expect(s).toMatchObject({ updates: 2, checkable: 2, errors: 1 })
  expect(rowStatus(row, entry("checked", true), ctx)?.error).toBeUndefined()
})

it("manual entries are never offered and never counted as checked", () => {
  const manual = entry("manual", true)
  expect(updateFor(manual, row, NOW)).toBeUndefined()
  const status = rowStatus(row, manual, ctx)
  expect(status?.base).toBe("manual_download")
  const s = summarize([status, rowStatus(row, entry("checked", true), ctx)])
  expect(s).toMatchObject({ checkable: 2, updates: 1, checked: 1, manual: 1, errors: 0 })
})

it("reconcileScan writes and keeps a manual entry", () => {
  const found = new Map()
  const manualPaths = new Set([row.path])
  const first = reconcileScan(empty, [row], [row], { ...result(), found, manualPaths }, "1.21.1", "neoforge", NOW)
  expect(first.entries[key(row)]).toEqual({ checkedAt: NOW, status: "manual" })
  const kept = reconcileScan(first, [row], [], result(), "1.21.1", "neoforge", NOW + 1000)
  expect(kept.entries[key(row)]?.status).toBe("manual")
  expect(rowStatus(row, kept.entries[key(row)], { ...ctx, now: NOW + 1000 })?.base).toBe("manual_download")
  expect(rowStatus(row, kept.entries[key(row)], { ...ctx, now: NOW + 25 * 3600 * 1000 })?.base).toBe("unchecked")
})

it("a failed check after a manual one never offers the restricted file", () => {
  const found = new Map()
  const first = reconcileScan(empty, [row], [row], { ...result(), found, manualPaths: new Set([row.path]) },
    "1.21.1", "neoforge", NOW)
  const check = result()
  check.found.clear()
  check.failedPaths.add(row.path)
  const failed = reconcileScan(first, [row], [row], check, "1.21.1", "neoforge", NOW + 1000)
  expect(failed.entries[key(row)]).toEqual({ checkedAt: NOW, offer: undefined, status: "failed" })
  expect(updateFor(failed.entries[key(row)], row, NOW + 1000)).toBeUndefined()
  expect(rowStatus(row, failed.entries[key(row)], { ...ctx, now: NOW + 1000 })?.base).toBe("check_failed")
})

it("a snapshot written before manual existed loads unchanged", () => {
  const old = { at: Date.now(), entries: { [key(row)]: { checkedAt: Date.now(), offer, status: "checked" } } }
  localStorage.setItem("desktop:updates:v1:" + JSON.stringify(["old", "1.21.1", "neoforge"]), JSON.stringify(old))
  const loaded = packUpdates("old", "1.21.1", "neoforge").read()
  expect(loaded.entries[key(row)]).toEqual(old.entries[key(row)])
  expect(rowStatus(row, loaded.entries[key(row)] as Entry, { ...ctx, now: Date.now() })?.base).toBe("update_available")
})
