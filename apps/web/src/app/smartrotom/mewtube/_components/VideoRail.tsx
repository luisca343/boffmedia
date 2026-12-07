"use client"

import type { ChannelInfo, Video } from "../types"
import { MEWTUBE_BASE, channelAvatarOf, formatDuration, thumbOf, videoIdOf } from "../_utils/youtube"
import { useVideoFormat } from "../_hooks/useVideoFormat"
import { SectionHeader, VideoCard } from "./ui"

/** A titled grid of video cards (auto-fill 250, gap 20). Avatars come from one channels call for the page. */
export function VideoRail({
  title,
  suffix,
  videos,
  channels,
}: {
  title: string
  suffix?: string
  videos: Video[]
  channels?: Record<string, ChannelInfo>
}) {
  const f = useVideoFormat()
  return (
    <section aria-label={title} className="flex flex-col gap-5">
      <SectionHeader title={title} suffix={suffix} />
      <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr))]">
        {videos.map((v) => {
          const channel = channels?.[v.snippet.channelId]
          return (
            <VideoCard
              key={videoIdOf(v)}
              href={`${MEWTUBE_BASE}/video/${videoIdOf(v)}`}
              thumb={thumbOf(v)}
              title={v.snippet.title}
              duration={formatDuration(v.contentDetails?.duration)}
              channelName={v.snippet.channelTitle}
              channelHref={`${MEWTUBE_BASE}/channel/${v.snippet.channelId}`}
              channelAvatar={channel ? channelAvatarOf(channel) : undefined}
              meta={f.meta(v)}
            />
          )
        })}
      </div>
    </section>
  )
}
