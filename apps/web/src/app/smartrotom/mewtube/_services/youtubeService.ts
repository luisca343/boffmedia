import { fetchSource } from "@/components/smartrotom/behavior/media/sourceFetch"
import type { ChannelInfo, Page, PlaylistInfo, SearchResult, Video, YtComment } from "../types"
import { videoIdOf } from "../_utils/youtube"

/**
 * YouTube reads through the server proxy. Every call goes through
 * `fetchSource`, so a failure throws a typed MediaSourceError the screens draw
 * as an error, never as an empty list. Costs per screen are in plan D-08.
 */

interface YtList<T> {
  items?: T[]
  nextPageToken?: string
}

const VIDEO_PARTS = "snippet,statistics,contentDetails"

function ytUrl(resource: string, params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams({ resource })
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") sp.set(k, v)
  return `/api/youtube?${sp.toString()}`
}

/** videos.list per 50 ids (1 unit each), returned in the order asked. Missing ids are dropped. */
export async function videosByIds(ids: string[]): Promise<Video[]> {
  const unique = Array.from(new Set(ids.filter(Boolean)))
  if (unique.length === 0) return []
  const parts: string[][] = []
  for (let i = 0; i < unique.length; i += 50) parts.push(unique.slice(i, i + 50))
  const lists = await Promise.all(
    parts.map((part) => fetchSource<YtList<Video>>(ytUrl("videos", { part: VIDEO_PARTS, id: part.join(",") }))),
  )
  const byId = new Map(lists.flatMap((data) => data.items ?? []).map((v) => [videoIdOf(v), v]))
  return unique.map((id) => byId.get(id)).filter((v): v is Video => Boolean(v))
}

function viewCountOf(v: Video): number {
  const n = Number(v.statistics?.viewCount)
  return Number.isFinite(n) ? n : 0
}

/**
 * One chart=mostPopular call of up to 13 (1 unit): the most-viewed video is the
 * featured one, the rest make the rail and never repeat it (D-36).
 */
export async function trending(
  region: string,
  hl: string,
  maxResults = 13,
): Promise<{ featured: Video | null; rail: Video[] }> {
  const data = await fetchSource<YtList<Video>>(
    ytUrl("videos", {
      part: VIDEO_PARTS,
      chart: "mostPopular",
      maxResults: String(maxResults),
      regionCode: region,
      hl,
    }),
  )
  const items = data.items ?? []
  if (items.length === 0) return { featured: null, rail: [] }
  let top = items[0]
  for (const v of items) if (viewCountOf(v) > viewCountOf(top)) top = v
  return { featured: top, rail: items.filter((v) => v !== top) }
}

/** Channels for a list of ids, keyed by id (one call, up to 50). */
export async function channelsByIds(ids: string[], statistics = false): Promise<Record<string, ChannelInfo>> {
  const unique = Array.from(new Set(ids.filter(Boolean))).slice(0, 50)
  if (unique.length === 0) return {}
  const data = await fetchSource<YtList<ChannelInfo>>(
    ytUrl("channels", { part: statistics ? "snippet,statistics" : "snippet", id: unique.join(",") }),
  )
  return Object.fromEntries((data.items ?? []).map((c) => [c.id, c]))
}

export async function video(id: string): Promise<Video | null> {
  const [v] = await videosByIds([id])
  return v ?? null
}

export async function channel(id: string): Promise<ChannelInfo | null> {
  const data = await fetchSource<YtList<ChannelInfo>>(
    ytUrl("channels", { part: "snippet,statistics,brandingSettings,contentDetails", id }),
  )
  return data.items?.[0] ?? null
}

/** A page of a channel's uploads: playlistItems, then the videos call that adds durations and views (2 units). */
export async function uploads(playlistId: string, pageToken?: string): Promise<Page<Video>> {
  const list = await fetchSource<YtList<Video>>(
    ytUrl("playlistItems", { part: "snippet,contentDetails", playlistId, maxResults: "24", pageToken }),
  )
  const ids = (list.items ?? []).map((it) => {
    const detail = (it as { contentDetails?: { videoId?: string } }).contentDetails?.videoId
    return detail ?? videoIdOf(it)
  })
  return { items: await videosByIds(ids), nextPageToken: list.nextPageToken }
}

/** The uploads playlist of each channel, keyed by channel id: one channels.list contentDetails call (1 unit, up to 50 ids). */
export async function uploadsPlaylists(channelIds: string[]): Promise<Record<string, string>> {
  const unique = Array.from(new Set(channelIds.filter(Boolean))).slice(0, 50)
  if (unique.length === 0) return {}
  const data = await fetchSource<YtList<{ id: string; contentDetails?: { relatedPlaylists?: { uploads?: string } } }>>(
    ytUrl("channels", { part: "contentDetails", id: unique.join(",") }),
  )
  const out: Record<string, string> = {}
  for (const c of data.items ?? []) {
    const uploadsId = c.contentDetails?.relatedPlaylists?.uploads
    if (uploadsId) out[c.id] = uploadsId
  }
  return out
}

/** The ids of the latest uploads of one playlist, newest first (one playlistItems call, 1 unit). */
export async function latestUploadIds(playlistId: string, maxResults: number): Promise<string[]> {
  const list = await fetchSource<YtList<Video>>(
    ytUrl("playlistItems", { part: "contentDetails", playlistId, maxResults: String(maxResults) }),
  )
  return (list.items ?? []).map((it) => {
    const detail = (it as { contentDetails?: { videoId?: string } }).contentDetails?.videoId
    return detail ?? videoIdOf(it)
  })
}

export async function playlist(listId: string): Promise<PlaylistInfo | null> {
  const data = await fetchSource<YtList<PlaylistInfo>>(ytUrl("playlists", { part: "snippet,contentDetails", id: listId }))
  return data.items?.[0] ?? null
}

/**
 * The queue of a ?list= playlist: playlistItems, then one videos call for the
 * current video and the queue together (2 units). `queue` keeps the playlist's
 * order and includes the current video, which is null when it is not in the list.
 */
export async function playlistQueue(
  listId: string,
  currentId: string,
): Promise<{ current: Video | null; queue: Video[] }> {
  const list = await fetchSource<YtList<Video>>(
    ytUrl("playlistItems", { part: "snippet,contentDetails", playlistId: listId, maxResults: "50" }),
  )
  const listed = (list.items ?? []).map((it) => {
    const detail = (it as { contentDetails?: { videoId?: string } }).contentDetails?.videoId
    return detail ?? videoIdOf(it)
  })
  const fetched = await videosByIds([currentId, ...listed.filter((id) => id !== currentId)])
  const byId = new Map(fetched.map((v) => [videoIdOf(v), v]))
  return {
    current: byId.get(currentId) ?? null,
    queue: listed.map((id) => byId.get(id)).filter((v): v is Video => Boolean(v)),
  }
}

interface RawComment {
  id: string
  snippet: {
    topLevelComment: {
      snippet: {
        authorDisplayName: string
        authorProfileImageUrl?: string
        textOriginal?: string
        textDisplay: string
        likeCount: number
        publishedAt: string
      }
    }
  }
}

/** A page of top comments (1 unit). Comments turned off throw a `comments_disabled` MediaSourceError. */
export async function comments(videoId: string, pageToken?: string): Promise<Page<YtComment>> {
  const data = await fetchSource<YtList<RawComment>>(
    ytUrl("commentThreads", { part: "snippet", videoId, maxResults: "20", order: "relevance", pageToken }),
  )
  return {
    items: (data.items ?? []).map((it) => {
      const c = it.snippet.topLevelComment.snippet
      return {
        id: it.id,
        author: c.authorDisplayName,
        authorAvatar: c.authorProfileImageUrl,
        text: c.textOriginal ?? c.textDisplay,
        likes: c.likeCount,
        publishedAt: c.publishedAt,
      }
    }),
    nextPageToken: data.nextPageToken,
  }
}

interface RawSearchItem {
  id: { kind?: string; videoId?: string; channelId?: string; playlistId?: string }
}

export interface SearchPage {
  results: SearchResult[]
  playlists: PlaylistInfo[]
  /** Channels of this page by id: the channel hits plus the owners of the video hits (for avatars). */
  channels: Record<string, ChannelInfo>
  nextPageToken?: string
}

/**
 * One search.list for videos, channels and playlists together (100 units), then
 * three enrichment calls (1 unit each, skipped when there is nothing to enrich):
 * videos for durations and views, channels for names and subscribers, playlists
 * for the item count (D-08).
 */
export async function search(q: string, pageToken?: string): Promise<SearchPage> {
  const hits = await fetchSource<YtList<RawSearchItem>>(
    ytUrl("search", { part: "snippet", q, type: "video,channel,playlist", maxResults: "25", pageToken }),
  )
  const items = hits.items ?? []
  const videoIds = items.map((i) => i.id.videoId).filter((id): id is string => Boolean(id))
  const channelIds = items.map((i) => i.id.channelId).filter((id): id is string => Boolean(id))
  const playlistIds = items.map((i) => i.id.playlistId).filter((id): id is string => Boolean(id))

  const videos = await videosByIds(videoIds)
  // One channels call serves the channel hits and the avatars of the video owners.
  const owners = videos.map((v) => v.snippet.channelId)
  const [channels, lists] = await Promise.all([
    channelsByIds([...channelIds, ...owners], true),
    playlistIds.length === 0
      ? Promise.resolve<PlaylistInfo[]>([])
      : fetchSource<YtList<PlaylistInfo>>(
          ytUrl("playlists", { part: "snippet,contentDetails", id: playlistIds.slice(0, 50).join(",") }),
        ).then((r) => r.items ?? []),
  ])
  const videoById = new Map(videos.map((v) => [videoIdOf(v), v]))

  const results: SearchResult[] = []
  for (const it of items) {
    if (it.id.videoId) {
      const v = videoById.get(it.id.videoId)
      if (v) results.push({ kind: "video", video: v })
    } else if (it.id.channelId) {
      const c = channels[it.id.channelId]
      if (c) results.push({ kind: "channel", channel: c })
    }
  }
  const playlistOrder = new Map(playlistIds.map((id, i) => [id, i]))
  const playlists = lists.slice().sort((a, b) => (playlistOrder.get(a.id) ?? 0) - (playlistOrder.get(b.id) ?? 0))
  return { results, playlists, channels, nextPageToken: hits.nextPageToken }
}
