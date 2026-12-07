import type { ServerCreatorDto, WallStreamDto } from "@boffmedia/shared"
import type { TwitchSearchChannel } from "../types"

/** Lower-case and strip accents, so "Luísca" matches "luisca". */
function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}

/**
 * Twitch's channel search ranks by its own relevance, so a linked player's
 * channel can be missing from the first page even when it matches the query
 * exactly. Linked server creators that match by login or display name are
 * added (once) ahead of Twitch's results; live state and game come from the
 * wall when they are on it.
 */
export function withServerCreators(
  channels: readonly TwitchSearchChannel[],
  creators: readonly ServerCreatorDto[] | undefined,
  live: readonly WallStreamDto[] | undefined,
  q: string,
): TwitchSearchChannel[] {
  const needle = fold(q.trim())
  if (!needle || !creators?.length) return [...channels]
  const present = new Set(channels.map((c) => c.broadcaster_login.toLowerCase()))
  const added: TwitchSearchChannel[] = creators
    .filter((c) => c.source === "linked")
    .filter((c) => !present.has(c.login.toLowerCase()))
    .filter((c) => fold(c.login).includes(needle) || fold(c.displayName).includes(needle))
    .map((c) => {
      const onAir = live?.find((s) => s.twitchUserId === c.twitchUserId)
      return {
        id: c.twitchUserId,
        broadcaster_login: c.login,
        display_name: c.displayName,
        broadcaster_language: onAir?.language ?? "",
        game_id: onAir?.gameId ?? "",
        game_name: onAir?.gameName ?? "",
        is_live: !!onAir,
        tag_ids: [],
        tags: [],
        thumbnail_url: c.profileImageUrl,
        title: onAir?.title ?? "",
        started_at: onAir?.startedAt,
      }
    })
  return [...added, ...channels]
}
