import { expect, it, vi } from "vitest"
import { autoIdentify, findUpdates, identifyRows, type ContentRow } from "./usePackContent"
import { rememberedMatch } from "../../services/modVersions"

const { lookup, versions, cf, cfVersions } = vi.hoisted(() => ({ lookup: vi.fn(), versions: vi.fn(), cf: vi.fn(), cfVersions: vi.fn() }))
vi.mock("../../runtime", () => ({ catalogVersionsByHashes: lookup, catalogVersions: versions, curseforgeIdentify: cf, curseforgeVersions: cfVersions, curseforgeProjects: async () => [] }))
vi.mock("@boffmedia/ui", () => ({ catalogLoaderOf: (loader: string) => loader }))

const hash = "b".repeat(128)
const row: ContentRow = {
  path: "mods/a.jar", fileName: "a.jar", name: "a", size: 10, isMod: true,
  installed: true, optional: false, enabled: true, kind: "override", lockId: "sha512:" + hash,
}
it("automatically resolves exact hashes without touching private rows or failing offline", async () => {
  const local = { ...row, localOnly: true, lockId: "sha512:" + "d".repeat(128) }
  const unknown = { ...row, lockId: "sha512:" + "e".repeat(128) }
  lookup.mockResolvedValueOnce([{ sha512: hash, projectId: "abc", fileId: "exact" }])
  const result = await autoIdentify([row, local, unknown])
  expect(lookup).toHaveBeenLastCalledWith([hash, "e".repeat(128)])
  expect(result[0]).toMatchObject({ kind: "modrinth", versionId: "exact", lockId: row.lockId })
  expect(result[1]).toBe(local)
  expect(result[2]).toBe(unknown)
  lookup.mockRejectedValueOnce(Error("offline"))
  expect(await autoIdentify([row])).toEqual([row])
})

const current = { fileId: "old", releaseType: "release", datePublished: "2026-01-01" }
const newer = { fileId: "new", releaseType: "release", datePublished: "2026-02-01" }

it("identifies local mods, caches matches, and checks only identified projects", async () => {
  const cache = new Map()
  vi.stubGlobal("localStorage", { getItem: cache.get.bind(cache), setItem: cache.set.bind(cache) })
  try {
    lookup.mockResolvedValue([{ sha512: hash, projectId: "abc", fileId: "old" }])
    const rows = await identifyRows([row, { ...row, path: "mods/private.jar", lockId: "sha512:" + "c".repeat(128) }])
    expect(rows[0].lockId).toBe(row.lockId)
    expect(rememberedMatch(row.lockId)).toEqual({ projectId: "abc", versionId: "old", provider: "modrinth" })
    versions.mockResolvedValue([current, newer])
    const result = await findUpdates(rows, "1.21.1", "neoforge")
    expect(versions).toHaveBeenCalledWith("abc", { gameVersion: "1.21.1", loader: "neoforge" }, true)
    expect(result.checked).toBe(1)
    expect(result.found.get(row.path)?.versionId).toBe("new")
  } finally { vi.unstubAllGlobals() }
})

it("distinguishes a failed lookup and missing baseline from a current release", async () => {
  versions.mockRejectedValueOnce(Error("offline")).mockResolvedValueOnce([newer])
    .mockResolvedValueOnce([current, { ...newer, releaseType: "beta" }])
  const rows = ["a","b","c"].map(projectId => ({
    ...row, projectId, kind: "modrinth" as const, versionId: "old",
  }))
  const result = await findUpdates(rows, "1.16.5", "forge")
  expect(result).toMatchObject({ checked: 1, failed: 1, unavailable: 1 })
  expect(result.found.size).toBe(0)
})

it("limits fallback to misses, preserves locks and skips restricted releases", async () => {
  const unknown = "c".repeat(128)
  const rows = [row, {...row, path:"mods/b.jar", lockId:"sha512:" + unknown},
    {...row, path:"mods/private.jar", localOnly: true, lockId:"sha512:" + "d".repeat(128)}]
  lookup.mockResolvedValue([{sha512:hash, projectId:"abc", fileId:"old"}])
  cf.mockResolvedValue([{sha512:unknown, projectId:"123", fileId:"old", downloadable:true}])
  const identified = await identifyRows(rows,"pack")
  expect(lookup).toHaveBeenLastCalledWith([hash, unknown], true)
  expect(cf).toHaveBeenCalledWith("pack",[unknown])
  expect(identified[1]).toMatchObject({kind:"curseforge",lockId:rows[1].lockId})
  expect(identified[2].projectId).toBeUndefined()
  cfVersions.mockResolvedValue([current, {...newer,downloadable:false}])
  const scan = await findUpdates([identified[1]],"1.21.1","neoforge")
  expect(scan.checked).toBe(1)
  expect(scan.found.size).toBe(0)
  cfVersions.mockResolvedValue([current,newer])
  expect((await findUpdates([identified[1]],"1.21.1","neoforge")).found.get("mods/b.jar")?.versionId).toBe("new")
})

it("preserves Modrinth results on CurseForge outages", async () => {
  const failed = vi.fn()
  lookup.mockResolvedValue([{sha512:hash, projectId:"abc", fileId:"old"}])
  cf.mockRejectedValueOnce(Error("offline"))
  const result = await identifyRows([row,{...row,lockId:"sha512:" + "c".repeat(128)}],"pack",failed)
  expect(result[0].kind).toBe("modrinth")
  expect(result[1].kind).toBe("override")
  expect(failed).toHaveBeenCalledOnce()
})

it("flags a newest restricted file as manual when no newer downloadable exists", async () => {
  cfVersions.mockResolvedValue([current, {...newer,downloadable:false}])
  const r = await findUpdates([{...row, kind:"curseforge", projectId:"123", versionId:"old", lockId:"sha512:" + "c".repeat(128)}],"1.21.1","neoforge")
  expect(r.found.size).toBe(0)
  expect(r.manualPaths.has(row.path)).toBe(true)
})

it("offers the downloadable intermediate when the newest is restricted", async () => {
  const middle = {...newer, fileId:"mid", versionNumber:"1.5", datePublished:"2026-02-01"}
  const newest = {...newer, fileId:"top", downloadable:false, datePublished:"2026-03-01"}
  cfVersions.mockResolvedValue([newest, middle, current])
  const r = await findUpdates([{...row, kind:"curseforge", projectId:"123", versionId:"old", lockId:"sha512:" + "c".repeat(128)}],"1.21.1","neoforge")
  expect(r.found.get(row.path)?.versionId).toBe("mid")
  expect(r.manualPaths.size).toBe(0)
})

it("keeps the backend's code for a failed lookup, and none for a bare error", async () => {
  cfVersions.mockRejectedValueOnce({ message: "x", needs_signin: false, code: "cf_unavailable" })
  versions.mockRejectedValueOnce(Error("offline"))
  const cfRow = {...row, kind:"curseforge" as const, projectId:"123", versionId:"old"}
  const mrRow = {...row, path:"mods/b.jar", kind:"modrinth" as const, projectId:"abc", versionId:"old"}
  const r = await findUpdates([cfRow, mrRow], "1.21.1", "neoforge")
  expect(r.failed).toBe(2)
  expect(r.failureCodes.get(cfRow.path)).toBe("cf_unavailable")
  expect(r.failureCodes.has(mrRow.path)).toBe(false)
})
