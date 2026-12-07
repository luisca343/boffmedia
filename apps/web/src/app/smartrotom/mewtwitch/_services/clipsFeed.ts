import type { TwitchClip } from "../types"
import {
  CHANNEL_DAYS,
  CHANNEL_FEED_CLIPS,
  PER_CHANNEL,
  POPULAR_DAYS,
  POPULAR_GAMES,
  POPULAR_PER_GAME,
  mergeByViews,
  mergeNewestFirst,
  startedAt,
} from "../_utils/clipsPlan"
import { twitchAPI, type Page } from "./twitchAPI"

/**
 * The clips feed's fan-out (D-53). Each function makes at most one Helix call
 * per channel or game it is given; the callers cap the ids with `channelCap`,
 * so a tab stays inside the 13-call budget. Everything goes through the Helix
 * route and its TTL.
 */

/**
 * Runs the calls together. One channel failing leaves the others' clips; only
 * when every call failed does the failure propagate, so "Twitch did not
 * answer" is never read as "no clips".
 */
async function settle(calls: Array<Promise<Page<TwitchClip>>>): Promise<TwitchClip[][]> {
  const results = await Promise.allSettled(calls)
  const ok = results.flatMap((r) => (r.status === "fulfilled" ? [r.value.items] : []))
  if (ok.length === 0 && results.length > 0) {
    const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected")
    throw failed?.reason ?? new Error("clips")
  }
  return ok
}

/** Server and following: the first clips of each channel over the last 30 days, newest first. */
export async function fetchChannelsFeed(
  channelIds: readonly string[],
  now: number = Date.now(),
): Promise<TwitchClip[]> {
  if (channelIds.length === 0) return []
  const since = startedAt(now, CHANNEL_DAYS)
  const lists = await settle(channelIds.map((id) => twitchAPI.clipsByBroadcaster(id, since, PER_CHANNEL)))
  return mergeNewestFirst(lists)
}

/** Populares en Twitch: games/top first 3, then each game's first 10 clips over the last 7 days, by views. */
export async function fetchPopularFeed(now: number = Date.now()): Promise<TwitchClip[]> {
  const games = await twitchAPI.topGames(POPULAR_GAMES)
  if (games.items.length === 0) return []
  const since = startedAt(now, POPULAR_DAYS)
  const lists = await settle(
    games.items.slice(0, POPULAR_GAMES).map((g) => twitchAPI.clipsByGame(g.id, since, POPULAR_PER_GAME)),
  )
  return mergeByViews(lists)
}

/** One channel's clips over the last 30 days, most viewed first. The channel page's featured block reads the same call. */
export async function fetchChannelFeed(broadcasterId: string, now: number = Date.now()): Promise<TwitchClip[]> {
  const page = await twitchAPI.clipsByBroadcaster(broadcasterId, startedAt(now, CHANNEL_DAYS), CHANNEL_FEED_CLIPS)
  return mergeByViews([page.items])
}
