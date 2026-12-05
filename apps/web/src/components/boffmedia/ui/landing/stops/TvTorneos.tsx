"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Button, Icon } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useGetLeaderboards } from "@/hooks/events/useGetLeaderboards"
import { PlayerChip } from "@/components/boffmedia/ui/community/PlayerChip"
import { cn } from "@/lib/utils"
import { TvCP } from "../TvCP"
import { CTA_ROW, GLARE, HUD_FRAME, HudSweep, PRI_GLOW, TvCountdown } from "../landing-shared"
import { useLandingEvents } from "../landing-hooks"

interface Leader {
  nickname: string
  handle?: string | null
  avatar?: string | null
  totalPoints: number
}

const TOP = 5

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

/** Placeholder rows shaped like the ranking while it loads. */
function RankingSkeleton({ label }: { label: string }) {
  return (
    <ol className="m-0 grid list-none gap-0 p-0" aria-busy="true" aria-label={label}>
      {Array.from({ length: TOP }, (_, i) => (
        <li key={i} className="flex items-center gap-4 border-b border-solid border-line px-5 py-3.5 last:border-b-0">
          <span className="h-6 w-8 flex-none bg-line motion-safe:animate-pulse" aria-hidden="true" />
          <span className="h-9 w-9 flex-none bg-line motion-safe:animate-pulse" aria-hidden="true" />
          <span className="h-3.5 flex-1 bg-line motion-safe:animate-pulse" aria-hidden="true" />
        </li>
      ))}
    </ol>
  )
}

export function TvTorneos() {
  const t = useTranslations("boffmedia.landing.torneos")
  const ts = useTranslations("boffmedia.landing.stage")
  const { intlLocale, number: formatNumber } = useFormat()
  const { upcoming, error: eventsError, isLoading: eventsLoading } = useLandingEvents()
  const next = upcoming[0]
  const { leaderboards, error: rankError, isLoading: rankLoading, refetch: refetchRanking } = useGetLeaderboards()
  // Real standings only, and never a sample: the panel shows what the server returns.
  const leaders = React.useMemo(
    () =>
      ((Array.isArray(leaderboards) ? leaderboards : []) as Leader[])
        .filter((l) => l.totalPoints > 0)
        .sort((a, b) => b.totalPoints - a.totalPoints)
        .slice(0, TOP),
    [leaderboards],
  )

  return (
    <TvCP
      id="tv-cp4"
      n="04"
      side="r"
      title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
      lead={t("lead")}
      aside={
        <>
          <div
            className={cn(
              "relative mt-6 max-w-[34rem] border border-solid border-line-2 bg-panel text-txt cut-corner cut-corner-edge [--cut-line:var(--line-2)]",
              GLARE,
              HUD_FRAME,
            )}
            data-glare
          >
            <HudSweep />
            {next ? (
              <div className="flex flex-wrap items-center justify-between gap-5 p-5">
                <div className="min-w-0">
                  <p className="m-0 font-mono text-xs font-semibold uppercase tracking-wide text-txt-muted">{t("nextEvent")}</p>
                  <p className="m-0 mt-1 break-words font-display text-xl font-bold">{next.title}</p>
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
                    {eventsLoading ? t("loadingShort") : eventsError ? t("unavailableShort") : t("tba")}
                  </p>
                  <p className="m-0 mt-2 font-body text-13 leading-[1.5] text-txt-muted">
                    {eventsLoading ? t("loading") : eventsError ? t("unavailable") : t("noneScheduled")}
                  </p>
                </div>
                <BracketArt />
              </div>
            )}
          </div>
          <div className={CTA_ROW}>
            <Button variant="pri" iconRight="arrow" href="/torneos" className={PRI_GLOW}>
              {t("ctaTournaments")}
            </Button>
            <Button href="/clasificacion" variant="ghost" className="border border-line">
              {t("ctaRanking")}
            </Button>
          </div>
        </>
      }
    >
      <section
        aria-labelledby="tv-ranking-title"
        data-glare
        className={cn(
          "relative border border-solid border-line-2 bg-panel text-txt cut-corner cut-corner-edge [--cut-line:var(--line-2)]",
          GLARE,
          HUD_FRAME,
        )}
      >
        <HudSweep />
        <div className="flex items-baseline justify-between gap-4 border-b border-solid border-line px-5 pb-3 pt-4">
          <h3 id="tv-ranking-title" className="m-0 font-display text-18 font-bold uppercase tracking-text text-txt">
            {t("rankingTitle")}
          </h3>
          <Link
            href="/clasificacion"
            className="inline-flex min-h-11 items-center font-mono text-11 font-semibold uppercase tracking-caps text-txt-muted no-underline transition-colors duration-[140ms] hover:text-[rgba(var(--zr),var(--zg),var(--zb),1)] focus-edge"
          >
            {t("rankingViewAll")}
          </Link>
        </div>
        {rankLoading && leaders.length === 0 && !rankError ? (
          <RankingSkeleton label={ts("loading")} />
        ) : rankError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
            <p className="m-0 font-body text-14 leading-[1.5] text-txt-muted">{t("rankingError")}</p>
            <Button size="sm" onClick={() => void refetchRanking()}>
              {ts("retry")}
            </Button>
          </div>
        ) : leaders.length === 0 ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-4 px-5 py-7">
            <p className="m-0 max-w-[36ch] font-body text-14 leading-[1.55] text-txt-muted">{t("rankingEmpty")}</p>
            <Link
              href="/torneos"
              className="inline-flex min-h-11 items-center gap-2 font-display text-15 font-bold uppercase leading-none tracking-text text-txt no-underline transition-colors duration-[140ms] hover:text-[rgba(var(--zr),var(--zg),var(--zb),1)] focus-edge"
            >
              {t("rankingEmptyCta")}
              <Icon name="arrow" size={13} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ol className="m-0 grid list-none p-0">
            {leaders.map((l, i) => (
              <li key={`${l.nickname}-${i}`} className="flex items-center gap-4 border-b border-solid border-line px-5 py-3 last:border-b-0">
                <span className="w-9 flex-none font-display text-28 font-extrabold italic leading-none text-[rgba(var(--zr),var(--zg),var(--zb),1)] tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <PlayerChip
                  name={l.nickname}
                  handle={l.handle}
                  avatarUrl={l.avatar}
                  podium={i === 0}
                  size="sm"
                  className="min-w-0 flex-1"
                />
                <span className="flex-none font-mono text-12 font-semibold text-txt-muted tabular-nums">
                  {t("points", { count: formatNumber(l.totalPoints) })}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </TvCP>
  )
}
