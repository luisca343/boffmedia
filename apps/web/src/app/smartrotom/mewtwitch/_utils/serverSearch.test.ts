import { describe, expect, it } from "vitest"
import type { ServerCreatorDto, WallStreamDto } from "@boffmedia/shared"
import type { TwitchSearchChannel } from "../types"
import { withServerCreators } from "./serverSearch"

const creator = (over: Partial<ServerCreatorDto>): ServerCreatorDto =>
  ({
    twitchUserId: "1",
    login: "luisca343",
    displayName: "Luisca343",
    profileImageUrl: "https://img/p.png",
    source: "linked" as ServerCreatorDto["source"],
    player: { uuid: "u", name: "Luisca343" },
    ...over,
  }) as ServerCreatorDto

const twitchRow = (login: string): TwitchSearchChannel => ({
  broadcaster_language: "es",
  broadcaster_login: login,
  display_name: login,
  game_id: "",
  game_name: "",
  id: login,
  is_live: false,
  tag_ids: [],
  tags: [],
  thumbnail_url: "",
  title: "",
})

describe("withServerCreators", () => {
  it("adds a matching linked creator Twitch did not return, first", () => {
    const out = withServerCreators([twitchRow("luiscardosoo")], [creator({})], [], "luisca")
    expect(out.map((c) => c.broadcaster_login)).toEqual(["luisca343", "luiscardosoo"])
    expect(out[0].thumbnail_url).toBe("https://img/p.png")
    expect(out[0].is_live).toBe(false)
  })

  it("never duplicates a creator Twitch already returned", () => {
    const out = withServerCreators([twitchRow("LUISCA343")], [creator({})], [], "luisca")
    expect(out).toHaveLength(1)
  })

  it("matches accent- and case-insensitively, by login or display name", () => {
    expect(withServerCreators([], [creator({ displayName: "Luísca" })], [], "LUISCA")).toHaveLength(1)
    expect(withServerCreators([], [creator({})], [], "pikachu")).toHaveLength(0)
  })

  it("leaves curated channels to Twitch's own ranking", () => {
    expect(withServerCreators([], [creator({ source: "curated" as ServerCreatorDto["source"] })], [], "luisca")).toHaveLength(0)
  })

  it("takes live state and game from the wall", () => {
    const live = [{ twitchUserId: "1", gameId: "9", gameName: "Pokémon", title: "t", language: "es", startedAt: "x" }] as WallStreamDto[]
    const [row] = withServerCreators([], [creator({})], live, "luisca")
    expect(row.is_live).toBe(true)
    expect(row.game_name).toBe("Pokémon")
  })

  it("returns Twitch's list untouched for an empty query or no creators", () => {
    const rows = [twitchRow("a")]
    expect(withServerCreators(rows, [creator({})], [], "  ")).toEqual(rows)
    expect(withServerCreators(rows, undefined, [], "luisca")).toEqual(rows)
  })
})
