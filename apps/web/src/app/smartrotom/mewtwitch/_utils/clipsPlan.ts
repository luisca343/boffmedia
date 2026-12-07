import type { ServerCreatorDto } from "@boffmedia/shared"
import type { TwitchClip } from "../types"
import { MEWTWITCH_BASE } from "./twitch"

/**
 * The clips feed's rules (D-53), as pure functions: which channels a tab asks
 * about, how many Helix calls that costs, how the answers merge and how the
 * viewer steps between clips. No React, no fetching.
 */

export type ClipsTab = "server" | "following" | "popular" | "channel"

/** The three chips, in order. `channel` has none: it is reached from a channel page. */
export const CHIP_TABS: readonly ClipsTab[] = ["server", "following", "popular"]

/** A tab never costs more than this many Helix calls (lookups plus clips). */
export const HELIX_BUDGET = 13
/** At most this many channels feed one tab. */
export const MAX_CHANNELS = 12
/** First clips taken from each channel. */
export const PER_CHANNEL = 5
/** Window for channel clips (server, following, channel). */
export const CHANNEL_DAYS = 30
/** Popular: first games of games/top, first clips of each, over this window. */
export const POPULAR_GAMES = 3
export const POPULAR_PER_GAME = 10
export const POPULAR_DAYS = 7
/** One channel's own feed and its featured block share this call. */
export const CHANNEL_FEED_CLIPS = 20
export const FEATURED_COUNT = 3

/**
 * Helix calls that are not clips calls, per tab:
 * - server: users (names and logins of the feed's channels); who is live comes from the wall (our API).
 * - following: streams (who is live, also the live check) + users.
 * - popular: games/top + users + streams (live check).
 * - channel: users (login to id, and the channel's face) + streams (live check).
 */
export const LOOKUP_CALLS: Record<ClipsTab, number> = {
  server: 1,
  following: 2,
  popular: 3,
  channel: 2,
}

/** Clips calls a tab makes when `available` channels (or games) could feed it. */
export function clipCalls(tab: ClipsTab, available: number): number {
  const n = Math.max(0, Math.floor(available))
  if (tab === "channel") return Math.min(n, 1)
  if (tab === "popular") return Math.min(n, POPULAR_GAMES)
  return Math.min(n, MAX_CHANNELS, HELIX_BUDGET - LOOKUP_CALLS[tab])
}

/** How many channels a tab may ask for, so lookups plus clips calls stay inside the budget. */
export function channelCap(tab: ClipsTab): number {
  return clipCalls(tab, Number.MAX_SAFE_INTEGER)
}

/** Total Helix calls a tab plans for `available` channels (or games). */
export function plannedCalls(tab: ClipsTab, available: number): number {
  return LOOKUP_CALLS[tab] + clipCalls(tab, available)
}

/**
 * Server tab: live creators first, in the wall's own order, then the rest
 * alphabetically by display name; cut to the cap. Returns Twitch user ids.
 */
export function orderServerChannels(
  creators: readonly ServerCreatorDto[],
  liveIdsInWallOrder: readonly string[],
  cap: number = channelCap("server"),
): string[] {
  const byId = new Map(creators.map((c) => [c.twitchUserId, c]))
  const liveSet = new Set<string>()
  const live: string[] = []
  for (const id of liveIdsInWallOrder) {
    if (byId.has(id) && !liveSet.has(id)) {
      liveSet.add(id)
      live.push(id)
    }
  }
  const rest = creators
    .filter((c) => !liveSet.has(c.twitchUserId))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "es", { sensitivity: "base" }))
    .map((c) => c.twitchUserId)
  return Array.from(new Set([...live, ...rest])).slice(0, cap)
}

/**
 * Following tab: live channels first, most viewers first, then the others in
 * the order they were followed (their names are not known without another
 * Helix call, so there is no alphabetical order here); cut to the cap.
 */
export function orderFollowedChannels(
  followIds: readonly string[],
  viewersById: ReadonlyMap<string, number>,
  cap: number = channelCap("following"),
): string[] {
  const unique = Array.from(new Set(followIds))
  const live = unique
    .filter((id) => viewersById.has(id))
    .sort((a, b) => (viewersById.get(b) ?? 0) - (viewersById.get(a) ?? 0))
  const rest = unique.filter((id) => !viewersById.has(id))
  return [...live, ...rest].slice(0, cap)
}

function dedupe(clips: readonly TwitchClip[]): TwitchClip[] {
  const seen = new Set<string>()
  return clips.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)))
}

/** Server and following: every list merged, newest first, a clip once. */
export function mergeNewestFirst(lists: readonly (readonly TwitchClip[])[]): TwitchClip[] {
  return dedupe(lists.flat()).sort((a, b) => {
    const d = Date.parse(b.created_at) - Date.parse(a.created_at)
    return d !== 0 && !Number.isNaN(d) ? d : a.id < b.id ? -1 : 1
  })
}

/** Popular: every list merged by view count, a clip once. */
export function mergeByViews(lists: readonly (readonly TwitchClip[])[]): TwitchClip[] {
  return dedupe(lists.flat()).sort((a, b) =>
    b.view_count !== a.view_count ? b.view_count - a.view_count : a.id < b.id ? -1 : 1,
  )
}

/** A channel's featured clips: the most viewed first. */
export function topFeatured(clips: readonly TwitchClip[], count: number = FEATURED_COUNT): TwitchClip[] {
  return mergeByViews([clips]).slice(0, count)
}

/** Helix `started_at` for "the last `days` days", floored to the hour so equal requests share the route's cache. */
export function startedAt(now: number, days: number): string {
  const HOUR = 3_600_000
  const from = Math.floor((now - days * 24 * HOUR) / HOUR) * HOUR
  return new Date(from).toISOString().replace(/\.\d{3}Z$/, "Z")
}

/** Index of the clip with this id; the first one when the id is missing or not in the feed. */
export function resolveIndex(clips: readonly TwitchClip[], id: string | undefined): number {
  if (!id) return 0
  const at = clips.findIndex((c) => c.id === id)
  return at < 0 ? 0 : at
}

/** The index one step before (-1) or after (+1), or null at either end: the feed does not wrap. */
export function stepIndex(index: number, length: number, dir: -1 | 1): number | null {
  const to = index + dir
  return to < 0 || to >= length ? null : to
}

const LOGIN = /^[A-Za-z0-9_]{1,25}$/

/** The tab a URL asks for; anything unknown is the server tab, and `channel` needs a valid login. */
export function parseTab(src: string | undefined, login: string | undefined): ClipsTab {
  if (src === "channel") return login && LOGIN.test(login) ? "channel" : "server"
  return src === "following" || src === "popular" ? src : "server"
}

/** Feed URL for a tab (and a clip in it). */
export function clipsHref(tab: ClipsTab, opts: { login?: string; clip?: string } = {}): string {
  const sp = new URLSearchParams({ src: tab })
  if (tab === "channel" && opts.login) sp.set("login", opts.login.toLowerCase())
  if (opts.clip) sp.set("clip", opts.clip)
  return `${MEWTWITCH_BASE}/clips?${sp.toString()}`
}
