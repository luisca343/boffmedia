import JSZip from "jszip"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { PacksService } from "@/services/api/boffmedia/packsService"
import type { OptionalFeature } from "@boffmedia/ui"
import { boffmediaEntries, groupsForFiles, parsePackArchive } from "./import-pack"

vi.mock("@/services/api/boffmedia/packsService", () => ({
  PacksService: { blobStatus: vi.fn(), uploadBlob: vi.fn(), resolveFile: vi.fn() },
}))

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

describe("parsePackArchive with a Boffmedia pack", () => {
  const feature = (id: string, paths: string[], requires?: string[]) => ({
    id,
    name: id,
    paths,
    default: true,
    ...(requires ? { requires } : {}),
  }) as OptionalFeature
  const archive = async () => {
    const zip = new JSZip()
    zip.file("overrides/mods/huge.jar", "bytes")
    zip.file(
      "modrinth.index.json",
      JSON.stringify({
        "boffmedia:manifest": {
          pack: { name: "Pack" },
          version: {
            dependencies: { minecraft: "1.21.1", neoforge: "21.1.268" },
            files: [
              {
                path: "mods/sodium.jar",
                sha512: sha("a"),
                fileSize: 1,
                env: { client: "optional", server: "required" },
                source: { kind: "modrinth", projectId: "p", versionId: "v" },
              },
              {
                path: "mods/huge.jar",
                sha512: sha("b"),
                fileSize: 143_725_808,
                source: { kind: "override", blobSha512: sha("b") },
              },
            ],
            optionalGroups: [
              {
                id: "perf",
                name: "Perf",
                select: "any",
                features: [feature("sodium", ["mods/sodium.jar"]), feature("huge", ["mods/huge.jar"])],
              },
            ],
          },
        },
      }),
    )
    return (await zip.generateAsync({ type: "arraybuffer" })) as unknown as File
  }

  beforeEach(() => {
    vi.mocked(PacksService.blobStatus).mockResolvedValue({
      success: true,
      statusCode: 200,
      data: { present: false, sizeBytes: null },
    })
  })

  // Cloudflare's 413 has no CORS headers: the browser throws instead of answering.
  it("keeps every other file when one upload dies on the network", async () => {
    vi.mocked(PacksService.uploadBlob).mockRejectedValue(new TypeError("Failed to fetch"))
    const result = await parsePackArchive(await archive(), () => {})
    if ("error" in result) throw new Error(result.error)
    expect(result.mods.map((m) => m.path)).toEqual(["mods/sodium.jar"])
    expect(result.failed).toEqual([{ path: "mods/huge.jar" }])
    expect(result.optionalGroups?.[0].features.map((f) => f.id)).toEqual(["sodium"])
  })

  it("carries env and optional groups across", async () => {
    vi.mocked(PacksService.uploadBlob).mockResolvedValue({
      success: true,
      statusCode: 201,
      data: { sha512: sha("b"), size: 5 },
    })
    const result = await parsePackArchive(await archive(), () => {})
    if ("error" in result) throw new Error(result.error)
    expect(result.failed).toEqual([])
    expect(result.mods).toHaveLength(2)
    expect(result.mods[0].env).toEqual({ client: "optional", server: "required" })
    expect(result.optionalGroups?.[0].features).toHaveLength(2)
  })

  it("says why the server refused a file", async () => {
    vi.mocked(PacksService.uploadBlob).mockResolvedValue({
      success: false,
      statusCode: 413,
      userMessage: "Sin cuota",
    })
    const result = await parsePackArchive(await archive(), () => {})
    if ("error" in result) throw new Error(result.error)
    expect(result.failed).toEqual([{ path: "mods/huge.jar", message: "Sin cuota" }])
  })

  it("drops a requirement on a feature that did not make it", () => {
    const groups = groupsForFiles(
      [
        {
          id: "g",
          name: "G",
          select: "any",
          features: [feature("a", ["mods/A.jar"], ["b"]), feature("b", ["mods/b.jar"])],
        },
      ],
      ["mods/a.jar"],
    )
    expect(groups[0].features).toEqual([feature("a", ["mods/A.jar"], [])])
  })
})
