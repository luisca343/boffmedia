"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { RegionPanel } from "../../_components/RegionPanel"
import {
  Avatar,
  Button,
  FollowButton,
  ResumeBar,
  SectionHeader,
  ServerTag,
  ShelfSkeleton,
  Skeleton,
  StatePanel,
  Thumb,
  VideoCard,
} from "../../_components/ui"
import { useServerChannelIds } from "../../_hooks/queries"
import { useChannel, useUploads } from "../../_hooks/useYoutube"
import { useWatched } from "../../_hooks/useWatched"
import { useVideoFormat } from "../../_hooks/useVideoFormat"
import { MEWTUBE_BASE, channelAvatarOf, formatDuration, thumbOf, videoIdOf } from "../../_utils/youtube"
import { ChannelAbout } from "./ChannelAbout"

/** "940 visitas · hace 3 días · visto al 78 %": the watched note joins the meta line. */
const withSeen = (meta: string, seen: string) => [meta, seen].filter(Boolean).join(" · ")

/**
 * Tube-Channel: banner (only when the channel has one), identity with Seguir,
 * the latest video beside About, and the latest uploads. Uploads the viewer
 * stopped partway show a ResumeBar and "visto al n %". No tab row and no sort
 * chips (there are no per-channel server views).
 */
export function ChannelView({ id }: { id: string }) {
  const t = useTranslations("mewtube.channel")
  const ts = useTranslations("mewtube.states")
  const tServer = useTranslations("mewtube.server")
  const f = useVideoFormat()
  const watched = useWatched()
  const online = useOnline()
  const channel = useChannel(id)
  const serverChannels = useServerChannelIds()
  const c = channel.data
  const uploads = useUploads(c?.contentDetails?.relatedPlaylists?.uploads)

  const frame = "mx-auto box-border flex max-w-mtb-page flex-col gap-7 px-mtb-gutter pb-[72px] pt-8"
  const state = toRegionState(channel, channel.data === null, online)

  if (state.kind === "loading") {
    return (
      <div className={frame}>
        <div role="status" aria-busy="true" aria-label={ts("loadingChannel")} className="flex flex-col gap-7">
          <div className="flex flex-wrap items-center gap-6">
            <Skeleton className="h-24 w-24 rounded-full" />
            <div className="flex flex-col gap-3">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-3.5 w-40" />
            </div>
          </div>
        </div>
      </div>
    )
  }
  if (state.kind === "error" || state.kind === "offline") {
    return (
      <div className={frame}>
        <RegionPanel state={state} />
      </div>
    )
  }
  if (state.kind === "empty" || !c) {
    return (
      <div className={frame}>
        <StatePanel
          kind="unavailable"
          title={ts("channelUnavailableTitle")}
          body={ts("channelUnavailableBody")}
          actions={
            <Button variant="accent" href={MEWTUBE_BASE}>
              {ts("backHome")}
            </Button>
          }
        />
      </div>
    )
  }

  const bannerUrl = c.brandingSettings?.image?.bannerExternalUrl
  const hiddenSubs = c.statistics.hiddenSubscriberCount
  const subscribers = hiddenSubs ? "" : f.count("subscribers", c.statistics.subscriberCount)
  const isServerChannel = serverChannels.data?.has(id) ?? false
  const videoCount = f.count("videos", c.statistics.videoCount)

  const pages = uploads.data?.pages
  const all = pages?.flatMap((p) => p.items) ?? []
  const latest = all[0]
  const rest = all.slice(1)
  const uploadsState = toRegionState(uploads, all.length === 0, online)

  return (
    <div className={frame}>
      {bannerUrl && (
        <div className="h-[220px] overflow-hidden rounded-mtb-2xl bg-mtb-raised">
          <img src={`${bannerUrl}=w1920`} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <Avatar kind="external" size={96} src={channelAvatarOf(c, true)} name={c.snippet.title} />
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
          <h1 className="m-0 font-mtb-display text-mtb-h1 text-mtb-ink [overflow-wrap:anywhere]">{c.snippet.title}</h1>
          {c.snippet.customUrl && <span className="text-mtb-body text-mtb-ink-2">{c.snippet.customUrl}</span>}
          {(isServerChannel || subscribers || videoCount) && (
            <span className="flex flex-wrap gap-x-4 gap-y-1 text-mtb-meta text-mtb-ink-3">
              {isServerChannel && <ServerTag label={tServer("channel")} />}
              {subscribers && <span>{subscribers}</span>}
              {videoCount && <span>{videoCount}</span>}
            </span>
          )}
        </div>
        <FollowButton channelId={id} />
      </div>

      <div className="flex flex-wrap items-start gap-x-10 gap-y-7">
        {uploadsState.kind === "loading" && (
          <Skeleton className="aspect-video min-w-0 flex-[1.2_1_480px] rounded-mtb-2xl" />
        )}
        {latest && (
          <Link
            href={`${MEWTUBE_BASE}/video/${videoIdOf(latest)}`}
            className="group flex min-w-0 flex-[1.2_1_480px] flex-col gap-3.5"
          >
            <span className="relative block">
              <Thumb
                src={thumbOf(latest, true)}
                duration={formatDuration(latest.contentDetails?.duration)}
                className="aspect-video w-full rounded-mtb-2xl"
                badgeClassName="bottom-3 right-3 px-2 py-1"
              >
                {watched.progressOf(videoIdOf(latest)) !== undefined && (
                  <ResumeBar percent={watched.progressOf(videoIdOf(latest)) ?? 0} />
                )}
              </Thumb>
              <span className="absolute left-3.5 top-3.5 flex h-7 items-center rounded-mtb-sm bg-mtb-ink px-2.5 font-mtb-display text-mtb-small font-semibold text-mtb-bg">
                {t("latest")}
              </span>
            </span>
            <span className="font-mtb-display text-mtb-h2 text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
              {latest.snippet.title}
            </span>
            {withSeen(f.meta(latest), watched.label(videoIdOf(latest))) && (
              <span className="text-mtb-meta text-mtb-ink-3">
                {withSeen(f.meta(latest), watched.label(videoIdOf(latest)))}
              </span>
            )}
          </Link>
        )}
        <ChannelAbout channel={c} />
      </div>

      <section aria-labelledby="mtb-uploads" className="mt-5 flex flex-col gap-5">
        <SectionHeader id="mtb-uploads" title={t("uploads")} />
        {uploadsState.kind === "loading" && <ShelfSkeleton label={ts("loadingVideos")} count={8} />}
        {(uploadsState.kind === "error" || uploadsState.kind === "offline") && <RegionPanel state={uploadsState} />}
        {uploadsState.kind === "empty" && (
          <StatePanel kind="empty" title={t("noUploadsTitle")} body={t("noUploadsBody")} />
        )}
        {uploadsState.kind === "ready" && (
          <>
            {rest.length > 0 && (
              <div className="grid gap-x-5 gap-y-7 [grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr))]">
                {rest.map((v) => (
                  <VideoCard
                    key={videoIdOf(v)}
                    href={`${MEWTUBE_BASE}/video/${videoIdOf(v)}`}
                    thumb={thumbOf(v)}
                    title={v.snippet.title}
                    duration={formatDuration(v.contentDetails?.duration)}
                    channelName={v.snippet.channelTitle}
                    channelHref={`${MEWTUBE_BASE}/channel/${id}`}
                    meta={withSeen(f.meta(v), watched.label(videoIdOf(v)))}
                    showChannel={false}
                    progress={watched.progressOf(videoIdOf(v))}
                  />
                ))}
              </div>
            )}
            {uploads.isFetchNextPageError && (
              <p role="alert" className="m-0 text-center text-mtb-meta text-mtb-bad">
                {t("loadMoreError")}
              </p>
            )}
            {uploads.hasNextPage && (
              <Button
                variant="quiet"
                className="self-center"
                disabled={uploads.isFetchingNextPage}
                aria-busy={uploads.isFetchingNextPage}
                onClick={() => void uploads.fetchNextPage()}
              >
                {t("loadMore")}
              </Button>
            )}
          </>
        )}
      </section>
    </div>
  )
}
