import { addFiles, replaceFile } from "./localPackEdit"
import { instanceDeletePath, localPackSave, localPackReplaceFile } from "../runtime"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { dropsLockedVersion, isModLocked, preference, savePreference, lookupBatches, setModLocked, sourceVersion } from "./modVersions"

beforeEach(() => {
  const values = new Map<string, string>()
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  })
})
afterEach(() => vi.unstubAllGlobals())

it("locks a version in one pack and guards replacement and deletion", () => {
  const current = [{ source: { kind: "modrinth", projectId: "abc", versionId: "v1" } }]
  const next = [{ source: { kind: "modrinth", projectId: "abc", versionId: "v2" } }]
  setModLocked("a", "v1", true)
  expect(isModLocked("a", "v1")).toBe(true)
  expect(dropsLockedVersion("a", current, next)).toBe(true)
  expect(dropsLockedVersion("a", current, [])).toBe(true)
  expect(dropsLockedVersion("b", current, next)).toBe(false)
  expect(dropsLockedVersion("a", current, [...current, ...next])).toBe(false)
  setModLocked("a", "v1", false)
  expect(dropsLockedVersion("a", current, next)).toBe(false)
})

it("recognizes versions in old imports and skips unrelated sources", () => {
  expect(
    sourceVersion({ kind: "url", url: "https://cdn.modrinth.com/data/project/versions/version/mod.jar" }),
  ).toBe("version")
  expect(
    sourceVersion({ kind: "url", url: "https://example.com/data/project/versions/version/mod.jar" }),
  ).toBeUndefined()
})

it("isolates failed project batches and deduplicates ids", async () => {
  const ids = Array.from({ length: 92 }, (_, i) => String(i))
  const load = vi.fn(async (batch: string[]) => {
    if (batch.includes("44")) throw Error("offline")
    return batch
  })
  const result = await lookupBatches([...ids, ...ids], load)
  expect(load).toHaveBeenCalledTimes(3)
  expect(result).toEqual([...ids.slice(0, 40), ...ids.slice(80)])
})

vi.mock("../i18n", () => ({ translate: (_ns: string, key: string) => key }))
vi.mock("../runtime", () => ({
  localPackGet: async () => ({
    version: {
      id: "original",
      files: [
        { path: "mods/old.jar", source: { kind: "modrinth", projectId: "abc", versionId: "v1" } },
        { path: "mods/keep.jar", source: { kind: "modrinth", projectId: "other", versionId: "v3" } },
      ],
    },
  }),
  localPackReplaceFile: vi.fn(async (_slug, _id, _old, _next, manifest) => manifest),
  localPackSave: vi.fn(async (manifest) => manifest),
  instanceDeletePath: vi.fn(),
  instanceInstallFiles: vi.fn(),
}))

const replacement = {
  path: "mods/new.jar",
  fileSize: 42,
  sha512: "a".repeat(128),
  source: { kind: "modrinth", projectId: "abc", versionId: "v2" },
}

it("blocks catalog replacement, direct edits and stale update confirmations before touching disk", async () => {
  vi.clearAllMocks()
  setModLocked("a", "v1", true)
  await expect(replaceFile("a", "mods/old.jar", replacement, "v1")).rejects.toThrow("versionLocked")
  await expect(addFiles("a", [replacement])).rejects.toThrow("versionLocked")
  setModLocked("a", "v1", false)
  await expect(replaceFile("a", "mods/old.jar", replacement, "stale")).rejects.toThrow("updateError")
  expect(localPackReplaceFile).not.toHaveBeenCalled()
  expect(localPackSave).not.toHaveBeenCalled()
  expect(instanceDeletePath).not.toHaveBeenCalled()
})

it("updates just the selected mod while another mod remains locked", async () => {
  setModLocked("a", "v3", true)
  const result = await replaceFile("a", "mods/old.jar", replacement, "v1")
  expect(localPackReplaceFile).toHaveBeenCalledWith("a", "original", "mods/old.jar", "mods/new.jar", result)
  expect(result.version.files.map((file) => file.path)).toEqual(["mods/new.jar", "mods/keep.jar"])
})

it("keeps local locks stable across identification and rejects changing the bytes", () => {
  const sha512 = "b".repeat(128)
  const file = { source: { kind: "override", blobSha512: sha512 }, sha512 }
  const key = sourceVersion(file.source)!
  expect(key).toBe("sha512:" + sha512)
  setModLocked("local", key, true)
  expect(dropsLockedVersion("local", [file], [file])).toBe(false)
  expect(dropsLockedVersion("local", [file], [replacement])).toBe(true)
  expect(dropsLockedVersion("other", [file], [replacement])).toBe(false)
  expect(sourceVersion({ kind: "url", url: "https://example.com/a.jar" }, sha512)).toBe(key)
})

it("propagates identification errors instead of claiming no matches", async () => {
  await expect(lookupBatches(["hash"], async () => { throw Error("offline") }, true))
    .rejects.toThrow("offline")
})

it("does not save or delete separately when the native download fails", async () => {
  vi.clearAllMocks()
  vi.mocked(localPackReplaceFile).mockRejectedValueOnce(Error("offline"))
  await expect(replaceFile("a", "mods/old.jar", replacement, "v1")).rejects.toThrow("offline")
  expect(localPackSave).not.toHaveBeenCalled()
  expect(instanceDeletePath).not.toHaveBeenCalled()
})

it("isolates manual associations and local-only preferences by pack", () => {
  const id = "sha512:" + "d".repeat(128)
  const link = {provider:"curseforge" as const,projectId:"42",versionId:"11"}
  savePreference("wingull",id,"local")
  savePreference("other",id,link)
  expect(preference("wingull",id)).toBe("local")
  expect(preference("other",id)).toEqual(link)
  savePreference("wingull",id)
  expect(preference("wingull",id)).toBeUndefined()
})
