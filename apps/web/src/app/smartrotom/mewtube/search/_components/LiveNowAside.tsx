"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { useLocale, useTranslations } from "next-intl"
import { mediaQueryOptions, toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { liveNow } from "../../_services/twitchLiveNow"
import { formatCount } from "../../_utils/youtube"
import { LiveTag, TextButton } from "../../_components/ui"

const MEWTWITCH_STREAM = "/smartrotom/mewtwitch/stream"

/**
 * "Ahora mismo en MewTwitch": one live card for the query. Absent when nothing
 * is live; a Helix failure shows its own one-line error, never an empty card.
 */
export function LiveNowAside({ q }: { q: string }) {
  const t = useTranslations("mewtube.search.liveNow")
  const locale = useLocale()
  const online = useOnline()
  const query = useQuery({
    queryKey: ["twitch", "liveNow", q],
    queryFn: () => liveNow(q),
    enabled: q.trim().length > 0,
    ...mediaQueryOptions,
    staleTime: 60_000,
  })
  // A successful answer with nobody live: the section is absent (not an error, not an empty card).
  if (query.isSuccess && query.data === null) return null
  const state = toRegionState(query, false, online)

  const live = query.data
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 font-mtb-display text-mtb-h4 text-mtb-ink">{t("title")}</h2>
      {state.kind === "loading" && (
        <div
          role="status"
          aria-busy="true"
          aria-label={t("loading")}
          className="h-[200px] rounded-mtb-2xl bg-mtb-surface"
        />
      )}
      {(state.kind === "error" || state.kind === "offline") && (
        <p role="status" className="m-0 flex flex-wrap items-center gap-x-3 text-mtb-meta text-mtb-ink-3">
          {t("error")}
          <TextButton onClick={state.retry}>{t("retry")}</TextButton>
        </p>
      )}
      {state.kind === "ready" && live && (
        <Link
          href={`${MEWTWITCH_STREAM}/${encodeURIComponent(live.login)}`}
          className="group flex flex-col gap-3 rounded-mtb-2xl bg-mtb-surface p-3"
        >
          <span className="relative block aspect-video overflow-hidden rounded-mtb-md bg-mtb-raised">
            {live.thumbnail && (
              <img src={live.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />
            )}
            <LiveTag label={t("live")} className="absolute left-2.5 top-2.5" />
          </span>
          <span className="flex flex-col gap-1 px-1 pb-1">
            <span className="font-mtb text-mtb-card text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
              {live.title}
            </span>
            <span className="text-mtb-meta text-mtb-ink-3">
              {t("meta", {
                channel: live.name,
                viewers: formatCount(live.viewers, locale),
              })}
            </span>
          </span>
        </Link>
      )}
    </section>
  )
}
