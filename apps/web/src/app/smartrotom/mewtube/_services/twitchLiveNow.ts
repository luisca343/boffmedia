import { fetchSource } from "@/components/smartrotom/behavior/media/sourceFetch"

/**
 * The search aside "Ahora mismo en MewTwitch": the first live channel Helix
 * returns for the query, plus its stream for title, viewers and thumbnail.
 * Two calls, page 1 only (D-08), both through the B1 Helix route.
 */

export interface LiveNow {
  login: string
  name: string
  title: string
  viewers: number
  thumbnail?: string
}

interface HelixList<T> {
  data?: T[]
}
interface HelixChannel {
  id: string
  broadcaster_login: string
  display_name: string
  is_live?: boolean
}
interface HelixStream {
  user_id: string
  user_login: string
  user_name: string
  title: string
  viewer_count: number
  thumbnail_url: string
}

function helixUrl(endpoint: string, params: Record<string, string>): string {
  return `/api/twitch/helix?${new URLSearchParams({ endpoint, ...params }).toString()}`
}

/** Twitch thumbnail templates carry {width}x{height}. */
function sized(url: string | undefined, w: number, h: number): string | undefined {
  return url?.replace("{width}", String(w)).replace("{height}", String(h))
}

/** `null` when nothing matching is live: the aside is then absent, which is not an error. */
export async function liveNow(q: string): Promise<LiveNow | null> {
  const found = await fetchSource<HelixList<HelixChannel>>(
    helixUrl("search/channels", { query: q, live_only: "true", first: "1" }),
  )
  const channel = found.data?.[0]
  if (!channel) return null
  const streams = await fetchSource<HelixList<HelixStream>>(helixUrl("streams", { user_id: channel.id }))
  const stream = streams.data?.[0]
  if (!stream) return null
  return {
    login: stream.user_login || channel.broadcaster_login,
    name: stream.user_name || channel.display_name,
    title: stream.title,
    viewers: stream.viewer_count,
    thumbnail: sized(stream.thumbnail_url, 640, 360),
  }
}
