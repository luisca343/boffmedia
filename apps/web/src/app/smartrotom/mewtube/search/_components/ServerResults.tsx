"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { RegionPanel } from "../../_components/RegionPanel"
import { Button, ChannelRow, FollowButton, RowsSkeleton, ServerTag, StatePanel, VideoRow } from "../../_components/ui"
import { useServerRails } from "../../_hooks/queries"
import { allServerVideos, useServerKind } from "../../_hooks/useServerKind"
import { useChannel } from "../../_hooks/useYoutube"
import { useVideoFormat } from "../../_hooks/useVideoFormat"
import { useWatched } from "../../_hooks/useWatched"
import { searchServer } from "../../_utils/serverSearch"
import { MEWTUBE_BASE, channelAvatarOf, formatClock, relativeTime } from "../../_utils/youtube"

const MAX_CHANNELS = 3
const MAX_VIDEOS = 10

/** A server channel as a result: the YouTube avatar and public counts when channels.list has them. */
function ServerChannelCard({ id, title }: { id: string; title: string }) {
  const t = useTranslations("mewtube.server")
  const f = useVideoFormat()
  const channel = useChannel(id).data
  const hidden = channel?.statistics.hiddenSubscriberCount
  const parts = [
    channel && !hidden ? f.count("subscribers", channel.statistics.subscriberCount) : "",
    channel ? f.count("videos", channel.statistics.videoCount) : "",
  ].filter(Boolean)
  return (
    <ChannelRow
      href={`${MEWTUBE_BASE}/channel/${id}`}
      name={channel?.snippet.title ?? title}
      avatar={channel ? channelAvatarOf(channel, true) : undefined}
      action={<FollowButton channelId={id} />}
      meta={
        <>
          <ServerTag label={t("channel")} />
          {parts.map((p) => ` · ${p}`).join("")}
        </>
      }
    />
  )
}

/**
 * "En Boffmedia", above the YouTube results: server channels whose name matches
 * the query, then server videos whose title or channel does. The match runs in
 * the browser over the server's rails. With no match the block is absent; it
 * only says anything on its own in the server-only scope (?scope=server).
 */
export function ServerResults({ q, only }: { q: string; only?: boolean }) {
  const t = useTranslations("mewtube.search")
  const ts = useTranslations("mewtube.states")
  const f = useVideoFormat()
  const watched = useWatched()
  const kindLabel = useServerKind()
  const online = useOnline()
  const rails = useServerRails()
  const state = toRegionState(rails, !rails.data, online)

  const found = useMemo(() => searchServer(rails.data ? allServerVideos(rails.data) : [], q), [rails.data, q])
  const channels = found.channels.slice(0, MAX_CHANNELS)
  const videos = found.videos.slice(0, MAX_VIDEOS)
  const hasMatch = channels.length > 0 || videos.length > 0

  // Mixed scope: a failed server read is one quiet line above the YouTube
  // results, never silence (silence would read as "no server matches").
  if (!only && state.kind === "error") {
    return (
      <p role="status" className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-mtb-meta text-mtb-ink-3">
        {t("serverUnavailable")}
        <Button variant="quiet" onClick={state.retry}>
          {ts("retry")}
        </Button>
      </p>
    )
  }
  if (!only && !hasMatch) return null

  return (
    <section aria-labelledby="mtb-server-results" className="flex flex-col gap-4">
      <h2 id="mtb-server-results" className="m-0 font-mtb-display text-mtb-h3 text-mtb-ink">
        {t("serverTitle")}
      </h2>
      {only && state.kind === "loading" && <RowsSkeleton label={t("serverLoading")} />}
      {only && (state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
      {only && state.kind !== "loading" && state.kind !== "error" && state.kind !== "offline" && !hasMatch && (
        <StatePanel
          kind="empty"
          title={t("serverEmptyTitle", { q })}
          body={t("serverEmptyBody")}
          actions={
            <Button variant="accent" href={`${MEWTUBE_BASE}/search?q=${encodeURIComponent(q)}`}>
              {t("serverEmptyAction")}
            </Button>
          }
        />
      )}
      {channels.map((c) => (
        <ServerChannelCard key={c.id} id={c.id} title={c.title} />
      ))}
      {videos.map((v) => (
        <VideoRow
          key={v.videoId}
          href={`${MEWTUBE_BASE}/video/${v.videoId}`}
          thumb={v.thumbnailUrl}
          title={v.title}
          duration={v.durationSec > 0 ? formatClock(v.durationSec) : undefined}
          meta={[kindLabel(v.kind), relativeTime(v.publishedAt, f.locale), watched.label(v.videoId)]
            .filter(Boolean)
            .join(" · ")}
          progress={watched.progressOf(v.videoId)}
          channelName={v.channelTitle}
          channelHref={`${MEWTUBE_BASE}/channel/${v.channelId}`}
        />
      ))}
    </section>
  )
}
