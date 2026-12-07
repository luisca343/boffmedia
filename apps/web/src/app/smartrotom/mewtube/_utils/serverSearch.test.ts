import { describe, expect, it } from "vitest"
import type { ServerVideoDto } from "@boffmedia/shared"
import { matchesQuery, searchServer } from "./serverSearch"

const video = (over: Partial<ServerVideoDto>): ServerVideoDto =>
  ({
    videoId: "a",
    title: "Final del torneo VGC",
    channelId: "UC1",
    channelTitle: "Torneos de Boffmedia",
    thumbnailUrl: "",
    publishedAt: "2026-12-01T00:00:00Z",
    durationSec: 100,
    kind: "replays",
    ...over,
  }) as ServerVideoDto

describe("matchesQuery", () => {
  it("ignores case and accents", () => {
    expect(matchesQuery("Guía de EQUIPOS", "guia equipos")).toBe(true)
  })
  it("needs every word", () => {
    expect(matchesQuery("Final del torneo", "final liga")).toBe(false)
  })
  it("never matches an empty query", () => {
    expect(matchesQuery("Final", "  ")).toBe(false)
  })
})

describe("searchServer", () => {
  const all = [
    video({}),
    video({
      videoId: "b",
      title: "Guía de Pokémon",
      channelId: "UC2",
      channelTitle: "Otro canal",
    }),
  ]
  it("returns a channel once and its videos", () => {
    const r = searchServer(all, "torneos")
    expect(r.channels).toEqual([{ id: "UC1", title: "Torneos de Boffmedia" }])
    expect(r.videos.map((v) => v.videoId)).toEqual(["a"])
  })
  it("matches a title without a channel hit", () => {
    const r = searchServer(all, "pokemon")
    expect(r.channels).toEqual([])
    expect(r.videos.map((v) => v.videoId)).toEqual(["b"])
  })
  it("finds nothing for a stranger query", () => {
    expect(searchServer(all, "zzz")).toEqual({ channels: [], videos: [] })
  })
})
