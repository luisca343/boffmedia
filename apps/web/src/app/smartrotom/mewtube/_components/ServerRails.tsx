"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import type { ServerRailsDto, ServerVideoDto } from "@boffmedia/shared"
import type { RegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { useVideoFormat } from "../_hooks/useVideoFormat"
import { MEWTUBE_BASE, formatClock, relativeTime } from "../_utils/youtube"
import { RegionPanel } from "./RegionPanel"
import { Chip, TextLink, VideoCard } from "./ui"

type Filter = "all" | "replays" | "guides"

const newestFirst = (a: ServerVideoDto, b: ServerVideoDto) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)

/** One server video as a card. The server sends no view counts, so the meta is its age. */
export function ServerVideoCard({ video }: { video: ServerVideoDto }) {
  const f = useVideoFormat()
  return (
    <VideoCard
      href={`${MEWTUBE_BASE}/video/${video.videoId}`}
      thumb={video.thumbnailUrl}
      title={video.title}
      duration={video.durationSec > 0 ? formatClock(video.durationSec) : undefined}
      channelName={video.channelTitle}
      channelHref={`${MEWTUBE_BASE}/channel/${video.channelId}`}
      meta={relativeTime(video.publishedAt, f.locale)}
    />
  )
}

const GRID = "grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr))]"

/**
 * Main's server regions (D-43): Hecho en Boffmedia (replays and guides, newest
 * first, with Todo / Torneos y replays / Guías) and Creadores del servidor.
 * A rail with no items is absent. A failed read draws one error box that names
 * YouTube and offers Reintentar; it is never an empty list.
 */
export function ServerRails({ state, rails }: { state: RegionState; rails?: ServerRailsDto }) {
  const t = useTranslations("mewtube.home")
  const ts = useTranslations("mewtube.server")
  const { isRotomAdmin } = useMediaIdentity()
  const [filter, setFilter] = useState<Filter>("all")

  const made = useMemo(() => [...(rails?.replays ?? []), ...(rails?.guides ?? [])].sort(newestFirst), [rails])
  const creators = rails?.creators ?? []
  const hasBoth = (rails?.replays.length ?? 0) > 0 && (rails?.guides.length ?? 0) > 0
  const shown = filter === "all" || !hasBoth ? made : made.filter((v) => v.kind === filter)
  const manage = isRotomAdmin ? (
    <TextLink href={`${MEWTUBE_BASE}/admin`} className="text-mtb-meta">
      {ts("manage")}
    </TextLink>
  ) : null

  if (state.kind === "error") {
    return (
      <section aria-labelledby="mtb-made-title" className="flex flex-col gap-5">
        <h2 id="mtb-made-title" className="m-0 font-mtb-display text-mtb-h2 text-mtb-ink">
          {t("madeTitle")}
        </h2>
        <RegionPanel state={state} />
      </section>
    )
  }
  if (state.kind !== "ready" && !(state.kind === "empty" && isRotomAdmin)) return null

  return (
    <>
      {(made.length > 0 || isRotomAdmin) && (
        <section aria-labelledby="mtb-made-title" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <h2 id="mtb-made-title" className="m-0 flex-[1_1_auto] font-mtb-display text-mtb-h2 text-mtb-ink">
              {t("madeTitle")}
            </h2>
            {hasBoth && (
              <div role="group" aria-label={t("madeFilters")} className="flex flex-wrap gap-2">
                <Chip pressed={filter === "all"} onClick={() => setFilter("all")}>
                  {t("filterAll")}
                </Chip>
                <Chip pressed={filter === "replays"} onClick={() => setFilter("replays")}>
                  {t("filterReplays")}
                </Chip>
                <Chip pressed={filter === "guides"} onClick={() => setFilter("guides")}>
                  {t("filterGuides")}
                </Chip>
              </div>
            )}
            {manage}
          </div>
          {made.length > 0 ? (
            <div className={GRID}>
              {shown.map((v) => (
                <ServerVideoCard key={v.videoId} video={v} />
              ))}
            </div>
          ) : (
            <p className="m-0 max-w-[560px] text-mtb-body text-mtb-ink-2">{t("madeEmptyAdmin")}</p>
          )}
        </section>
      )}
      {creators.length > 0 && (
        <section aria-labelledby="mtb-creators-title" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="mtb-creators-title" className="m-0 font-mtb-display text-mtb-h2 text-mtb-ink">
              {t("creatorsTitle")}
            </h2>
            <span className="text-mtb-meta text-mtb-ink-3">{t("creatorsNote")}</span>
          </div>
          <div className={GRID}>
            {creators.map((v) => (
              <ServerVideoCard key={v.videoId} video={v} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
