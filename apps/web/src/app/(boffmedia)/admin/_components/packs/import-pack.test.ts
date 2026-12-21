import { describe, expect, it } from "vitest"
import { boffmediaEntries } from "./import-pack"

const sha = (c: string) => c.repeat(128)

describe("boffmediaEntries", () => {
  it("keeps every source as the pack declares it", () => {
    const { mods, overrides, skipped } = boffmediaEntries({
      version: {
        files: [
          {
            path: "mods/jei.jar",
            sha512: sha("a"),
            fileSize: 10,
            source: { kind: "curseforge", projectId: 238222, fileId: 5846810 },
          },
          {
            path: "mods/sodium.jar",
            sha512: sha("b"),
            fileSize: 20,
            source: { kind: "modrinth", projectId: "AANobbMI", versionId: "abc123" },
          },
          {
            path: "mods/tool.jar",
            sha512: sha("c"),
            fileSize: 30,
            source: { kind: "url", url: "https://example.test/tool.jar" },
          },
        ],
      },
    })
    expect(skipped).toEqual([])
    expect(overrides).toEqual([])
    expect(mods.map((m) => [m.platform, m.key])).toEqual([
      ["curseforge", "curseforge:238222:5846810"],
      ["modrinth", "modrinth:AANobbMI:abc123"],
      ["url", "url:https://example.test/tool.jar"],
    ])
    expect(mods[0].source).toEqual({ kind: "curseforge", projectId: 238222, fileId: 5846810 })
  })

  it("sends override files to upload and lists what it cannot import", () => {
    const { mods, overrides, skipped } = boffmediaEntries({
      version: {
        files: [
          {
            path: "mods/watermedia_binaries.jar",
            sha512: sha("d"),
            fileSize: 40,
            source: { kind: "override", blobSha512: sha("D") },
          },
          { path: "roms/base.gba", sha512: sha("e"), source: { kind: "user-provided" } },
          {
            path: "shaderpacks/x.zip",
            sha512: sha("f"),
            env: { client: "unsupported" },
            source: { kind: "url", url: "https://example.test/x.zip" },
          },
        ],
        worlds: [{ folder: "Spawn" }],
      },
    })
    expect(mods).toEqual([])
    expect(overrides).toEqual([{ path: "mods/watermedia_binaries.jar", blobSha512: sha("d"), fileSize: 40 }])
    expect(skipped).toEqual(["roms/base.gba", "saves/Spawn"])
  })
})
