import { fetchSource } from "@/components/smartrotom/behavior/media/sourceFetch"
import type {
  TwitchClip,
  TwitchGame,
  TwitchScheduleSegment,
  TwitchSearchChannel,
  TwitchStream,
  TwitchUser,
  TwitchVideo,
} from "../types"

/**
 * Every Twitch call goes through the B1 Helix route (D-06): no token, no
 * client id and no direct call to Twitch from the browser. Errors propagate as
 * `MediaSourceError`: nothing here catches a failure into an empty list, so
 * the screens can tell "Twitch did not answer" from "nobody is live".
 */

interface HelixList<T> {
  data?: T[]
  pagination?: { cursor?: string }
  total?: number
}

export interface Page<T> {
  items: T[]
  /** Pass it back as `after` for the next page; absent on the last one. */
  cursor?: string
}

type Params = Record<string, string | number | string[] | undefined>

function helixUrl(endpoint: string, params: Params): string {
  const sp = new URLSearchParams({ endpoint })
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue
    sp.set(key, Array.isArray(value) ? value.join(",") : String(value))
  }
  return `/api/twitch/helix?${sp.toString()}`
}

async function list<T>(endpoint: string, params: Params): Promise<Page<T>> {
  const body = await fetchSource<HelixList<T>>(helixUrl(endpoint, params))
  return { items: body.data ?? [], cursor: body.pagination?.cursor }
}

async function one<T>(endpoint: string, params: Params): Promise<T | null> {
  const body = await fetchSource<HelixList<T>>(helixUrl(endpoint, params))
  return body.data?.[0] ?? null
}

/** Helix takes 100 ids a call: more are sent as parallel calls and merged, duplicates dropped. */
async function batched<T>(ids: string[], call: (chunk: string[]) => Promise<Page<T>>): Promise<T[]> {
  const unique = Array.from(new Set(ids))
  const calls: Array<Promise<Page<T>>> = []
  for (let i = 0; i < unique.length; i += 100) calls.push(call(unique.slice(i, i + 100)))
  return (await Promise.all(calls)).flatMap((page) => page.items)
}

export interface SearchResult {
  channels: TwitchSearchChannel[]
  categories: TwitchGame[]
  /** Streams of the live channels that matched, one call. */
  streams: TwitchStream[]
}

export const twitchAPI = {
  /** Most-watched live streams, 24 per page. */
  topStreams: (first: number, after?: string) => list<TwitchStream>("streams", { first, after }),

  streamsForGame: (gameId: string, first: number, after?: string) =>
    list<TwitchStream>("streams", { game_id: gameId, first, after }),

  /** `null` when the channel is not live: that is an answer, not a failure. */
  streamByLogin: (login: string) => one<TwitchStream>("streams", { user_login: login.toLowerCase() }),

  streamsByUserIds: (ids: string[]) =>
    ids.length === 0 ? Promise.resolve<Page<TwitchStream>>({ items: [] }) : list<TwitchStream>("streams", { user_id: ids, first: 100 }),

  /** Live state of any number of channels: Helix takes 100 ids a call, so more are sent as parallel calls. */
  streamsByUserIdsAll: async (ids: string[]): Promise<TwitchStream[]> =>
    batched(ids, (c) => list<TwitchStream>("streams", { user_id: c, first: 100 })),

  topGames: (first: number, after?: string) => list<TwitchGame>("games/top", { first, after }),

  gameById: (id: string) => one<TwitchGame>("games", { id }),

  userByLogin: (login: string) => one<TwitchUser>("users", { login: login.toLowerCase() }),

  usersByIds: async (ids: string[]): Promise<TwitchUser[]> => batched(ids, (c) => list<TwitchUser>("users", { id: c })),

  usersByLogins: async (logins: string[]): Promise<TwitchUser[]> =>
    batched(logins.map((l) => l.toLowerCase()), (c) => list<TwitchUser>("users", { login: c })),

  /** Language and category of a channel, live or not. */
  channelById: (id: string) =>
    one<{ broadcaster_id: string; broadcaster_language: string; game_name: string; title: string }>("channels", {
      broadcaster_id: id,
    }),

  /** The follower total, or undefined when Twitch does not hand it to an app token. */
  followerTotal: async (id: string): Promise<number | undefined> => {
    const body = await fetchSource<{ total?: number }>(helixUrl("channels/followers", { broadcaster_id: id }))
    return typeof body.total === "number" ? body.total : undefined
  },

  /**
   * A channel's upcoming segments, soonest first (D-45). The route answers a
   * channel with no schedule with an empty list, so `[]` means "nothing planned".
   */
  schedule: async (broadcasterId: string): Promise<TwitchScheduleSegment[]> => {
    const body = await fetchSource<{ data?: { segments?: TwitchScheduleSegment[] } }>(
      helixUrl("schedule", { broadcaster_id: broadcasterId, first: 10 }),
    )
    return body.data?.segments ?? []
  },

  /** Past broadcasts (archive), newest first. */
  userVideos: (userId: string, first: number) => list<TwitchVideo>("videos", { user_id: userId, type: "archive", first }),

  /** Past broadcasts by id, 100 a call (the account history rows). */
  videosByIds: async (ids: string[]): Promise<TwitchVideo[]> => batched(ids, (c) => list<TwitchVideo>("videos", { id: c })),

  /** Clips by id, 100 a call. */
  clipsByIds: async (ids: string[]): Promise<TwitchClip[]> => batched(ids, (c) => list<TwitchClip>("clips", { id: c })),

  /** One broadcaster's clips since `startedAt`, most viewed first (Helix order). One call. */
  clipsByBroadcaster: (broadcasterId: string, startedAt: string, first: number) =>
    list<TwitchClip>("clips", { broadcaster_id: broadcasterId, started_at: startedAt, first }),

  /** One category's clips since `startedAt`, most viewed first (Helix order). One call. */
  clipsByGame: (gameId: string, startedAt: string, first: number) =>
    list<TwitchClip>("clips", { game_id: gameId, started_at: startedAt, first }),

  videoById: (id: string) => one<TwitchVideo>("videos", { id }),

  clipById: (id: string) => one<TwitchClip>("clips", { id }),

  /** search/channels + search/categories + streams?user_id: three calls at most. */
  search: async (query: string): Promise<SearchResult> => {
    const [channels, categories] = await Promise.all([
      list<TwitchSearchChannel>("search/channels", { query, first: 20 }),
      list<TwitchGame>("search/categories", { query, first: 20 }),
    ])
    const liveIds = channels.items.filter((c) => c.is_live).map((c) => c.id)
    const streams = await twitchAPI.streamsByUserIds(liveIds)
    return { channels: channels.items, categories: categories.items, streams: streams.items }
  },
}
