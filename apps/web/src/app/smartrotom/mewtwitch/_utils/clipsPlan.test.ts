import { describe, expect, it } from "vitest"
import type { ServerCreatorDto } from "@boffmedia/shared"
import type { TwitchClip } from "../types"
import {
  CHIP_TABS,
  HELIX_BUDGET,
  channelCap,
  clipCalls,
  clipsHref,
  mergeByViews,
  mergeNewestFirst,
  orderFollowedChannels,
  orderServerChannels,
  parseTab,
  plannedCalls,
  resolveIndex,
  startedAt,
  stepIndex,
  topFeatured,
  type ClipsTab,
} from "./clipsPlan"

function clip(id: string, over: Partial<TwitchClip> = {}): TwitchClip {
  return {
    id,
    url: "",
    embed_url: "",
    broadcaster_id: "1",
    broadcaster_name: "b",
    creator_id: "",
    creator_name: "",
    video_id: "",
    game_id: "",
    language: "es",
    title: id,
    view_count: 0,
    created_at: "2026-12-01T00:00:00Z",
    thumbnail_url: "",
    duration: 10,
    is_featured: false,
    ...over,
  }
}

function creator(id: string, displayName: string): ServerCreatorDto {
  return {
    twitchUserId: id,
    login: displayName.toLowerCase(),
    displayName,
    profileImageUrl: "",
    source: "linked",
    player: null,
  } as unknown as ServerCreatorDto
}

describe("Helix budget", () => {
  const tabs: ClipsTab[] = ["server", "following", "popular", "channel"]
  it("never plans more than 13 calls for a tab, however many channels are available", () => {
    for (const tab of tabs) {
      for (const available of [0, 1, 3, 12, 13, 50, 1000]) {
        expect(plannedCalls(tab, available)).toBeLessThanOrEqual(HELIX_BUDGET)
      }
    }
  })
  it("takes 12 server channels, 11 followed (one call goes to who is live, one to names), 3 games, 1 channel", () => {
    expect(channelCap("server")).toBe(12)
    expect(channelCap("following")).toBe(11)
    expect(clipCalls("popular", 50)).toBe(3)
    expect(clipCalls("channel", 5)).toBe(1)
  })
  it("plans no clips calls when there is nothing to ask about", () => {
    expect(clipCalls("server", 0)).toBe(0)
    expect(clipCalls("popular", 0)).toBe(0)
  })
  it("offers the three chips and not the channel tab", () => {
    expect(CHIP_TABS).toEqual(["server", "following", "popular"])
  })
})

describe("orderServerChannels", () => {
  const creators = [creator("1", "Zeta"), creator("2", "alfa"), creator("3", "Beta"), creator("4", "Gamma")]
  it("puts live creators first in wall order, then the rest alphabetically", () => {
    expect(orderServerChannels(creators, ["4", "1"])).toEqual(["4", "1", "2", "3"])
  })
  it("ignores live ids that are not server creators and repeats", () => {
    expect(orderServerChannels(creators, ["99", "3", "3"])).toEqual(["3", "2", "4", "1"])
  })
  it("cuts to the cap", () => {
    const many = Array.from({ length: 20 }, (_, i) => creator(String(i + 1), `c${String(i).padStart(2, "0")}`))
    expect(orderServerChannels(many, [])).toHaveLength(12)
    expect(orderServerChannels(many, [], 3)).toEqual(["1", "2", "3"])
  })
})

describe("orderFollowedChannels", () => {
  it("puts live channels first, most viewers first, then follow order", () => {
    const viewers = new Map([
      ["b", 10],
      ["d", 50],
    ])
    expect(orderFollowedChannels(["a", "b", "c", "d"], viewers)).toEqual(["d", "b", "a", "c"])
  })
  it("cuts to the following cap and drops repeats", () => {
    const ids = Array.from({ length: 30 }, (_, i) => String(i))
    expect(orderFollowedChannels([...ids, "0"], new Map())).toHaveLength(channelCap("following"))
  })
})

describe("merging", () => {
  it("merges newest first and keeps a clip once", () => {
    const a = clip("a", { created_at: "2026-12-01T10:00:00Z" })
    const b = clip("b", { created_at: "2026-12-03T10:00:00Z" })
    const c = clip("c", { created_at: "2026-12-02T10:00:00Z" })
    expect(
      mergeNewestFirst([
        [a, b],
        [c, a],
      ]).map((x) => x.id),
    ).toEqual(["b", "c", "a"])
  })
  it("merges popular by view count, ties by id", () => {
    const lists = [[clip("a", { view_count: 5 }), clip("c", { view_count: 9 })], [clip("b", { view_count: 9 })]]
    expect(mergeByViews(lists).map((x) => x.id)).toEqual(["b", "c", "a"])
  })
  it("features the most viewed clips", () => {
    const clips = [
      clip("a", { view_count: 1 }),
      clip("b", { view_count: 30 }),
      clip("c", { view_count: 20 }),
      clip("d", { view_count: 10 }),
    ]
    expect(topFeatured(clips).map((x) => x.id)).toEqual(["b", "c", "d"])
  })
})

describe("stepping", () => {
  it("steps within the feed and stops at the ends", () => {
    expect(stepIndex(1, 3, 1)).toBe(2)
    expect(stepIndex(1, 3, -1)).toBe(0)
    expect(stepIndex(2, 3, 1)).toBeNull()
    expect(stepIndex(0, 3, -1)).toBeNull()
    expect(stepIndex(0, 0, 1)).toBeNull()
  })
  it("resolves a clip id to its index, or the first clip", () => {
    const clips = [clip("a"), clip("b")]
    expect(resolveIndex(clips, "b")).toBe(1)
    expect(resolveIndex(clips, "zzz")).toBe(0)
    expect(resolveIndex(clips, undefined)).toBe(0)
  })
})

describe("startedAt", () => {
  it("is the window start floored to the hour, without milliseconds", () => {
    const now = Date.parse("2026-12-07T15:42:11.500Z")
    expect(startedAt(now, 30)).toBe("2026-11-07T15:00:00Z")
    expect(startedAt(now, 7)).toBe("2026-11-30T15:00:00Z")
  })
})

describe("urls", () => {
  it("parses the tab and falls back to the server tab", () => {
    expect(parseTab("following", undefined)).toBe("following")
    expect(parseTab("popular", undefined)).toBe("popular")
    expect(parseTab("channel", "mapache_vgc")).toBe("channel")
    expect(parseTab("channel", undefined)).toBe("server")
    expect(parseTab("channel", "not a login")).toBe("server")
    expect(parseTab("nope", undefined)).toBe("server")
    expect(parseTab(undefined, undefined)).toBe("server")
  })
  it("builds feed links", () => {
    expect(clipsHref("server")).toBe("/smartrotom/mewtwitch/clips?src=server")
    expect(clipsHref("channel", { login: "Mapache_VGC", clip: "AbC" })).toBe(
      "/smartrotom/mewtwitch/clips?src=channel&login=mapache_vgc&clip=AbC",
    )
  })
})
