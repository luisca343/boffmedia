"use client"

import { useQuery } from "@tanstack/react-query"
import { mediaQueryOptions } from "@/components/smartrotom/behavior/media/regionState"
import { fetchChannelFeed, fetchChannelsFeed, fetchPopularFeed } from "../_services/clipsFeed"
import type { ClipsTab } from "../_utils/clipsPlan"

/**
 * One channel's clips (last 30 days, most viewed first). The channel page's
 * featured block and the feed's channel tab read the same key, so one Helix
 * call serves both.
 */
export function useChannelClips(broadcasterId: string | undefined) {
  return useQuery({
    queryKey: ["tw", "clips", "channel", broadcasterId ?? ""],
    queryFn: () => fetchChannelFeed(broadcasterId as string),
    enabled: !!broadcasterId,
    ...mediaQueryOptions,
    staleTime: 5 * 60_000,
  })
}

/**
 * The merged feed of a tab. `channelIds` are the already capped and ordered
 * channels for `server` and `following` (the key is the sorted set, so a live
 * channel reordering the list does not reload the feed); `popular` takes none. The `channel` tab
 * goes through `useChannelClips`.
 */
export function useClipsFeedQuery(tab: Exclude<ClipsTab, "channel">, channelIds: readonly string[], enabled: boolean) {
  return useQuery({
    queryKey: ["tw", "clips", "feed", tab, [...channelIds].sort().join(",")],
    queryFn: () => (tab === "popular" ? fetchPopularFeed() : fetchChannelsFeed(channelIds)),
    enabled,
    ...mediaQueryOptions,
    staleTime: 5 * 60_000,
  })
}
