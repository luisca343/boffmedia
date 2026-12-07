"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useVideosByIds, useWeeklyRanking } from "../_hooks/queries"
import { inRankOrder, rankedIds } from "../_utils/ranking"
import type { Video } from "../types"
import { MEWTUBE_BASE, formatDuration, thumbOf, videoIdOf } from "../_utils/youtube"
import { RegionPanel } from "./RegionPanel"
import { Thumb } from "./ui"

const meta = (v: Video) => [v.snippet.channelTitle, formatDuration(v.contentDetails?.duration)].filter(Boolean).join(" · ")

/**
 * "Lo más visto esta semana en Boffmedia" (Main F3, D-43): the server's order
 * of what was watched inside the server this week. The server sends no counts
 * and the rail draws none (OA-3). Absent while it loads and whenever the
 * server has nothing to rank (B-45); a failed read is an error box, never an
 * empty rail.
 */
export function WeeklyRanking() {
  const t = useTranslations("mewtube.library")
  const online = useOnline()
  const ranking = useWeeklyRanking()
  const ids = rankedIds(ranking.data?.items ?? [])
  const videos = useVideosByIds(ids)

  const first = toRegionState(ranking, ids.length === 0, online)
  const state = first.kind === "ready" ? toRegionState(videos, (videos.data?.length ?? 0) === 0, online) : first
  if (state.kind === "loading" || state.kind === "empty") return null

  const list = inRankOrder(ids, videos.data ?? [], videoIdOf)
  if (state.kind === "ready" && list.length === 0) return null
  const [top, ...rest] = list

  return (
    <section aria-labelledby="mtb-ranking-title" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="mtb-ranking-title" className="m-0 font-mtb-display text-mtb-h2 text-mtb-ink">
          {t("rankingTitle")}
        </h2>
        <span className="text-mtb-meta text-mtb-ink-3">{t("rankingNote")}</span>
      </div>
      {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
      {state.kind === "ready" && top && (
        <div className="flex flex-wrap gap-x-10 gap-y-6">
          <Link
            href={`${MEWTUBE_BASE}/video/${videoIdOf(top)}`}
            className="group flex min-w-0 flex-[1.2_1_420px] gap-5"
          >
            <span aria-hidden="true" className="shrink-0 font-mtb-display text-mtb-hero text-mtb-accent">
              1
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-3">
              <Thumb src={thumbOf(top, true)} className="aspect-video w-full rounded-mtb-xl" badgeClassName="hidden" />
              <span className="font-mtb-display text-mtb-h3 text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
                <span className="sr-only">{t("rankPlace", { n: 1 })} </span>
                {top.snippet.title}
              </span>
              <span className="text-mtb-meta text-mtb-ink-3">{meta(top)}</span>
            </span>
          </Link>
          {rest.length > 0 && (
            <ol className="m-0 flex min-w-0 flex-[1_1_420px] list-none flex-col p-0">
              {rest.map((v, i) => (
                <li key={videoIdOf(v)} className="border-t border-mtb-line">
                  <Link
                    href={`${MEWTUBE_BASE}/video/${videoIdOf(v)}`}
                    className="group box-border flex h-24 items-center gap-4"
                  >
                    <span
                      aria-hidden="true"
                      className="w-10 shrink-0 font-mtb-display text-mtb-h2 tabular-nums text-mtb-ink-3"
                    >
                      {i + 2}
                    </span>
                    <Thumb src={thumbOf(v)} className="h-[72px] w-32 rounded-mtb-md" badgeClassName="hidden" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate font-mtb text-mtb-card text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
                        <span className="sr-only">{t("rankPlace", { n: i + 2 })} </span>
                        {v.snippet.title}
                      </span>
                      <span className="truncate text-mtb-meta text-mtb-ink-3">{meta(v)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  )
}
