/**
 * YouTube Data API shapes MewTube reads. Calls go through the server proxy
 * (/api/youtube), which injects the API key: it never reaches the browser.
 */

export interface Thumbnails {
  default?: { url: string }
  medium?: { url: string }
  high?: { url: string }
  standard?: { url: string }
  maxres?: { url: string }
}

export interface Video {
  etag?: string
  id:
    | {
        kind?: string
        videoId?: string
      }
    | string
  snippet: {
    resourceId?: { videoId: string; kind?: string }
    title: string
    channelTitle: string
    channelId: string
    publishedAt: string
    description?: string
    thumbnails: Thumbnails
  }
  statistics?: {
    viewCount: string
    likeCount?: string
    commentCount?: string
  }
  contentDetails?: {
    /** ISO 8601, e.g. PT1H2M30S. */
    duration?: string
  }
  /** When it was watched on this device (history only). */
  timestamp?: number
}

export interface ChannelInfo {
  id: string
  snippet: {
    title: string
    description: string
    thumbnails: Thumbnails
    customUrl?: string
    publishedAt?: string
    country?: string
  }
  statistics: {
    subscriberCount?: string
    hiddenSubscriberCount?: boolean
    videoCount: string
    viewCount: string
  }
  brandingSettings?: {
    image?: { bannerExternalUrl?: string }
  }
  contentDetails?: {
    relatedPlaylists?: { uploads?: string }
  }
}

export interface PlaylistInfo {
  id: string
  snippet: {
    title: string
    channelTitle: string
    channelId?: string
    thumbnails: Thumbnails
  }
  contentDetails?: { itemCount?: number }
}

export interface YtComment {
  id: string
  author: string
  authorAvatar?: string
  text: string
  likes: number
  publishedAt: string
}

/** One search hit, in the order YouTube returned it. */
export type SearchResult =
  | { kind: "video"; video: Video }
  | { kind: "channel"; channel: ChannelInfo }

export interface Page<T> {
  items: T[]
  nextPageToken?: string
}
