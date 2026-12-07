"use client"

import { useTranslations } from "next-intl"
import type { RegionState } from "@/components/smartrotom/behavior/media/regionState"
import type { Video } from "../../types"
import { MEWTUBE_BASE, formatClock, formatDuration, thumbOf, videoIdOf } from "../../_utils/youtube"
import { allServerVideos } from "../../_hooks/useServerKind"
import { useServerRails } from "../../_hooks/queries"
import { useWatched } from "../../_hooks/useWatched"
import { QueueItem, Skeleton, TextButton } from "../../_components/ui"

/**
 * The watch page's queue. With ?list= it is that playlist ("n de m"); without,
 * the channel's recent uploads ("Más de <canal>"). The meta is the duration
 * until the library can say what was watched: then it reads "Visto" or "Visto
 * al <n> %". Absent when there is nothing.
 */
export function UpNext({
  currentId,
  listId,
  heading,
  position,
  videos,
  state,
}: {
  currentId: string
  listId?: string
  heading: string
  position?: { index: number; total: number }
  videos: Video[]
  state: RegionState
}) {
  const t = useTranslations("mewtube.watch")
  const watched = useWatched()
  if (state.kind === "empty") return null
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="m-0 font-mtb-display text-mtb-h4 text-mtb-ink">{heading}</h2>
        {position && position.index > 0 && (
          <span className="shrink-0 text-mtb-small text-mtb-ink-3">
            {t("queuePosition", {
              index: position.index,
              total: position.total,
            })}
          </span>
        )}
      </div>
      {state.kind === "loading" && (
        <div role="status" aria-busy="true" aria-label={t("queueLoading")} className="flex flex-col gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 p-1.5">
              <Skeleton className="h-[74px] w-[132px] rounded-mtb-sm" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      )}
      {(state.kind === "error" || state.kind === "offline") && (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-x-3 text-mtb-meta text-mtb-bad">
          {t("queueError")}
          <TextButton onClick={state.retry}>{t("retry")}</TextButton>
        </p>
      )}
      {state.kind === "ready" && (
        <div className="flex flex-col gap-3">
          {videos.map((v) => {
            const id = videoIdOf(v)
            const seen = watched.get(id)
            const seenText = seen ? (seen.kind === "partial" ? t("seenAt", { percent: seen.percent ?? 0 }) : t("seen")) : ""
            return (
              <QueueItem
                key={id}
                href={`${MEWTUBE_BASE}/video/${id}${listId ? `?list=${encodeURIComponent(listId)}` : ""}`}
                thumb={thumbOf(v)}
                title={v.snippet.title}
                meta={seenText || (formatDuration(v.contentDetails?.duration) ?? "")}
                current={id === currentId}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}

/**
 * "Más del servidor": up to six server videos under the queue, never the one
 * on screen. Absent when the server has nothing else or has not answered; the
 * watch page does not wait for it.
 */
export function MoreFromServer({ currentId }: { currentId: string }) {
  const t = useTranslations("mewtube.watch")
  const rails = useServerRails()
  const items = rails.data
    ? allServerVideos(rails.data)
        .filter((v) => v.videoId !== currentId)
        .slice(0, 6)
    : []
  if (items.length === 0) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 font-mtb-display text-mtb-h4 text-mtb-ink">{t("serverMore")}</h2>
      <div className="flex flex-col gap-3">
        {items.map((v) => (
          <QueueItem
            key={v.videoId}
            href={`${MEWTUBE_BASE}/video/${v.videoId}`}
            thumb={v.thumbnailUrl}
            title={v.title}
            meta={[v.channelTitle, v.durationSec > 0 ? formatClock(v.durationSec) : ""].filter(Boolean).join(" · ")}
          />
        ))}
      </div>
    </section>
  )
}
