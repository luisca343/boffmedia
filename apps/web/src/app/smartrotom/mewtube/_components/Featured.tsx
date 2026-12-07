"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import type { ServerVideoDto } from "@boffmedia/shared"
import type { Video } from "../types"
import { parseChapters } from "../_utils/chapters"
import { MEWTUBE_BASE, formatClock, formatDuration, relativeTime, thumbOf, videoIdOf } from "../_utils/youtube"
import { useServerKind } from "../_hooks/useServerKind"
import { useVideoFormat } from "../_hooks/useVideoFormat"
import { Button, I, Marquee, SaveToggle, ServerTag, TextLink, Thumb } from "./ui"

/** What the hero needs, whichever source it came from. */
type Hero = {
  id: string
  title: string
  description?: string
  channelId: string
  channelTitle: string
  thumb?: string
  duration?: string
  longDuration: string
  publishedAt: string
  chapters: number
  /** Set for the server's pick: the label that says what it is. */
  serverLabel?: string
}

/**
 * The featured video. It is the server's pick when /server-rails sends one
 * ("En cartel · Replay del servidor", with the same label in its meta). When
 * the server has none it is the most-viewed item of the trending call (D-36),
 * the P1 stand-in. Its actions are Reproducir and Ver más tarde.
 */
export function Featured({ video, server }: { video?: Video; server?: ServerVideoDto }) {
  const t = useTranslations("mewtube.home")
  const f = useVideoFormat()
  const kindLabel = useServerKind()

  let hero: Hero
  if (server) {
    hero = {
      id: server.videoId,
      title: server.title,
      channelId: server.channelId,
      channelTitle: server.channelTitle,
      thumb: server.thumbnailUrl,
      duration: server.durationSec > 0 ? formatClock(server.durationSec) : undefined,
      longDuration: f.longDuration(`PT${Math.max(0, Math.round(server.durationSec))}S`),
      publishedAt: server.publishedAt,
      chapters: 0,
      serverLabel: kindLabel(server.kind),
    }
  } else if (video) {
    hero = {
      id: videoIdOf(video),
      title: video.snippet.title,
      description: video.snippet.description,
      channelId: video.snippet.channelId,
      channelTitle: video.snippet.channelTitle,
      thumb: thumbOf(video, true),
      duration: formatDuration(video.contentDetails?.duration),
      longDuration: f.longDuration(video.contentDetails?.duration),
      publishedAt: video.snippet.publishedAt,
      chapters: parseChapters(video.snippet.description).length,
    }
  } else {
    return null
  }
  const href = `${MEWTUBE_BASE}/video/${hero.id}`

  return (
    <section aria-labelledby="mtb-featured-title" className="flex flex-wrap items-center gap-x-12 gap-y-8">
      <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
        <div className="font-mtb-display text-mtb-meta font-semibold text-mtb-accent-text">
          {hero.serverLabel ? t("eyebrowServer", { kind: hero.serverLabel }) : t("eyebrow")}
        </div>
        <h1
          id="mtb-featured-title"
          title={hero.title}
          className="m-0 line-clamp-3 font-mtb-display text-mtb-hero text-mtb-ink [text-wrap:balance] mtb-short:line-clamp-2"
        >
          {hero.title}
        </h1>
        {hero.description && (
          <p className="m-0 line-clamp-3 max-w-[520px] text-mtb-lede text-mtb-ink-2 mtb-short:line-clamp-1">
            {hero.description}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-mtb-meta text-mtb-ink-3">
          <TextLink href={`${MEWTUBE_BASE}/channel/${hero.channelId}`} className="text-mtb-meta">
            {hero.channelTitle}
          </TextLink>
          {hero.serverLabel && <ServerTag label={hero.serverLabel} />}
          {hero.longDuration && <span>{hero.longDuration}</span>}
          <span>{relativeTime(hero.publishedAt, f.locale)}</span>
          {hero.chapters > 0 && <span>{t("chapters", { count: hero.chapters })}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button href={href} variant="accent" size="lg">
            <I.play size={14} />
            {t("play")}
          </Button>
          <SaveToggle videoId={hero.id} kind="later" />
        </div>
      </div>
      <Link
        href={href}
        aria-label={t("playTitle", { title: hero.title })}
        className="flex min-w-0 flex-[1.35_1_520px] flex-col gap-2"
      >
        <Marquee id="a" />
        <span className="relative grid aspect-video place-items-center">
          {/* Thumb's own class list is `relative`; cx does not merge, so the
              absolute placement lives on a wrapper and Thumb just fills it. */}
          <span className="absolute inset-0">
            <Thumb
              src={hero.thumb}
              duration={hero.duration}
              className="h-full w-full rounded-mtb-2xl"
              badgeClassName="bottom-3.5 right-3.5 px-2 py-1"
            />
          </span>
          <span className="relative grid h-[84px] w-[84px] place-items-center rounded-full bg-mtb-accent text-mtb-accent-ink">
            <I.play size={30} />
          </span>
        </span>
        <Marquee id="b" />
      </Link>
    </section>
  )
}
