"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { Button } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useGetEvents } from "@/hooks/events/useGetEvents"
import { cn } from "@/lib/utils"
import { TvCP } from "../TvCP"
import { CTA_ROW, GLARE, HUD_FRAME, HudSweep, PRI_GLOW, TvCountdown } from "../landing-shared"

export function TvTorneos() {
  const t = useTranslations("boffmedia.landing.torneos")
  const { intlLocale } = useFormat()
  const { events, error, isLoading } = useGetEvents({ status: "upcoming", type: "event" })
  const next = useMemo(() => {
    const now = Date.now()
    return events
      .filter((event) => event.visibility === "public" && event.startDate)
      .map((event) => ({
        title: event.title,
        startsAt: Date.parse(event.startDate ?? ""),
      }))
      .filter((event) => event.startsAt > now)
      .sort((a, b) => a.startsAt - b.startsAt)[0]
  }, [events])

  return (
    <TvCP
      id="tv-cp3"
      n="03"
      side="l"
      title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
      lead={t("lead")}
    >
      <div
        data-glare
        className={cn(
          "relative border border-solid border-line-2 bg-base-deep text-txt cut-corner cut-corner-edge [--cut-line:var(--line-2)]",
          GLARE,
          HUD_FRAME,
        )}
      >
        <HudSweep />
        {next ? (
          <div className="flex flex-wrap items-center justify-between gap-5 p-5">
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold uppercase tracking-wide text-txt-muted">{t("nextEvent")}</p>
              <p className="mt-1 break-words font-display text-xl font-bold">{next.title}</p>
              <time className="mt-1 block text-sm text-txt-muted" dateTime={new Date(next.startsAt).toISOString()}>
                {new Intl.DateTimeFormat(intlLocale, { dateStyle: "medium", timeStyle: "short" }).format(next.startsAt)}
              </time>
            </div>
            <TvCountdown key={next.startsAt} compact to={next.startsAt} />
          </div>
        ) : (
          <p className="p-5 text-txt-muted" role="status">
            {isLoading ? t("loading") : error ? t("unavailable") : t("noneScheduled")}
          </p>
        )}
      </div>
      <div className={CTA_ROW}>
        <Button variant="pri" iconRight="arrow" href="/torneos" className={PRI_GLOW}>{t("ctaTournaments")}</Button>
        <Button href="/clasificacion" variant="ghost" className="border border-line">{t("ctaRanking")}</Button>
      </div>
    </TvCP>
  )
}