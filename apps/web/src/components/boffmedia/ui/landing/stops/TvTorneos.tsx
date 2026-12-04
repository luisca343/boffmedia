"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { Button } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useGetEvents } from "@/hooks/events/useGetEvents"
import { useGetLeaderboards } from "@/hooks/events/useGetLeaderboards"
import { cn } from "@/lib/utils"
import { TvCP } from "../TvCP"
import { CTA_ROW, GLARE, HUD_FRAME, HudSweep, PRI_GLOW, TvCountdown } from "../landing-shared"

interface Leader {
  nickname: string
  totalPoints: number
}

/** A blank 4-player bracket: the shape of a tournament without inventing one. */
function BracketArt() {
  const slot = "fill-[var(--panel)] stroke-[var(--line-2)]"
  const wire = "fill-none stroke-[var(--line-2)]"
  return (
    <svg viewBox="0 0 124 80" className="h-auto w-[8.5rem] flex-none max-[420px]:hidden" aria-hidden="true">
      {[4, 22, 48, 66].map((y) => (
        <rect key={y} x="1" y={y} width="34" height="10" className={slot} strokeWidth="1" />
      ))}
      <path d="M35 9h6v18h-6M35 53h6v18h-6M41 18h7M41 62h7" className={wire} strokeWidth="1" />
      <rect x="48" y="13" width="30" height="10" className={slot} strokeWidth="1" />
      <rect x="48" y="57" width="30" height="10" className={slot} strokeWidth="1" />
      <path d="M78 18h6v44h-6M84 40h8" className={wire} strokeWidth="1" />
      <rect
        x="92"
        y="34"
        width="31"
        height="12"
        className="fill-[rgba(var(--zr),var(--zg),var(--zb),0.16)] stroke-[rgba(var(--zr),var(--zg),var(--zb),1)] transition-[fill,stroke] duration-[260ms]"
        strokeWidth="1.25"
      />
    </svg>
  )
}

export function TvTorneos() {
  const t = useTranslations("boffmedia.landing.torneos")
  const { intlLocale, number: formatNumber } = useFormat()
  const { events, error, isLoading } = useGetEvents({ status: "upcoming", type: "event" })
  const { leaderboards } = useGetLeaderboards()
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
  // Real standings only; the block is absent until someone has points.
  const leaders = useMemo(
    () =>
      ((Array.isArray(leaderboards) ? leaderboards : []) as Leader[])
        .filter((l) => l.totalPoints > 0)
        .sort((a, b) => b.totalPoints - a.totalPoints)
        .slice(0, 3),
    [leaderboards],
  )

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
          "relative border border-solid border-line-2 bg-base-deep text-txt [[data-theme=light]_&]:bg-panel cut-corner cut-corner-edge [--cut-line:var(--line-2)]",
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
          <div className="flex items-center justify-between gap-6 p-5" role="status">
            <div className="min-w-0">
              <p className="m-0 font-mono text-xs font-semibold uppercase tracking-wide text-txt-muted">{t("nextTournament")}</p>
              <p className="m-0 mt-1.5 font-display text-28 font-extrabold uppercase italic leading-none text-txt">
                {isLoading ? t("loadingShort") : error ? t("unavailableShort") : t("tba")}
              </p>
              <p className="m-0 mt-2 font-body text-13 leading-[1.5] text-txt-muted">
                {isLoading ? t("loading") : error ? t("unavailable") : t("noneScheduled")}
              </p>
            </div>
            <BracketArt />
          </div>
        )}
        {leaders.length > 0 && (
          <div className="border-t border-solid border-line px-5 pb-4 pt-3.5">
            <p className="m-0 mb-2 font-mono text-xs font-semibold uppercase tracking-wide text-txt-muted">{t("topRanking")}</p>
            <ol className="m-0 grid list-none gap-1.5 p-0">
              {leaders.map((l, i) => (
                <li key={`${l.nickname}-${i}`} className="flex items-baseline gap-3">
                  <span
                    className="w-7 flex-none font-display text-20 font-extrabold italic leading-none text-transparent [-webkit-text-stroke:1.2px_rgba(var(--zr),var(--zg),var(--zb),1)]"
                    aria-hidden="true"
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="sr-only">{i + 1}.</span>
                  <span className="min-w-0 flex-1 truncate font-display text-16 font-bold uppercase tracking-text text-txt">{l.nickname}</span>
                  <span className="font-mono text-12 font-semibold text-txt-muted tabular-nums">{t("points", { count: formatNumber(l.totalPoints) })}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      <div className={CTA_ROW}>
        <Button variant="pri" iconRight="arrow" href="/torneos" className={PRI_GLOW}>{t("ctaTournaments")}</Button>
        <Button href="/clasificacion" variant="ghost" className="border border-line">{t("ctaRanking")}</Button>
      </div>
    </TvCP>
  )
}
