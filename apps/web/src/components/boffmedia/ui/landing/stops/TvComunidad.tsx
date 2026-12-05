"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Icon } from "@boffmedia/ui"
import { TvCP } from "../TvCP"
import { CTA_ROW, GLARE, HUD_FRAME, HudSweep, PRI_GLOW } from "../landing-shared"
import { DISCORD, TV3_STATS_FLOOR } from "../landing-data"
import { useLandingEvents } from "../landing-hooks"
import { useSiteActivity, useSiteStats } from "@/hooks/community/useCommunity"
import { useFormat } from "@boffmedia/ui/useFormat"
import { findToolEntryById, getToolHref, isToolEntryVisible } from "@/data/games"
import { useToolAccessView } from "@/components/boffmedia/ui/tools/ToolAccessProvider"

interface Place {
  key: "forum" | "raffles" | "achievements" | "calendar"
  href: string
}

/** Where the community actually lives. Sorteos follows its tool gate, like the nav. */
function usePlaces(): Place[] {
  const view = useToolAccessView()
  return React.useMemo(() => {
    const raffles = findToolEntryById("misc.sorteos")
    return [
      { key: "forum", href: "/foro" },
      ...(raffles && isToolEntryVisible(raffles, view) ? [{ key: "raffles", href: getToolHref("otros", "sorteos") } as Place] : []),
      { key: "achievements", href: "/logros" },
      { key: "calendar", href: "/calendario" },
    ] as Place[]
  }, [view])
}

/** One panel of the stage. Loading, empty and error states are the panel's own. */
function StagePanel({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      data-glare
      className={cn(
        "relative flex min-w-0 flex-col border border-solid border-line bg-panel text-txt cut-bl cut-edge-bl [--cut-e:16px] [--cut-line:var(--line)]",
        GLARE,
        HUD_FRAME,
      )}
    >
      <HudSweep />
      <h3 id={id} className="m-0 border-b border-solid border-line px-5 py-4 font-mono text-12 font-semibold uppercase leading-none tracking-caps text-txt">
        {title}
      </h3>
      {children}
    </section>
  )
}

function PanelState({ children, role }: { children: React.ReactNode; role?: "alert" }) {
  return (
    <div role={role} className="flex flex-1 flex-col items-start justify-center gap-4 px-5 py-7">
      {children}
    </div>
  )
}

function PanelSkeleton({ label, rows }: { label: string; rows: number }) {
  return (
    <ul className="m-0 grid list-none p-0" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-4 border-b border-solid border-line px-5 py-4 last:border-b-0">
          <span className="h-11 w-12 flex-none bg-line motion-safe:animate-pulse" aria-hidden="true" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-3.5 w-3/4 bg-line motion-safe:animate-pulse" aria-hidden="true" />
            <span className="h-3 w-1/2 bg-line motion-safe:animate-pulse" aria-hidden="true" />
          </span>
        </li>
      ))}
    </ul>
  )
}

export function TvComunidad() {
  const t = useTranslations("boffmedia.landing.comunidad")
  const ts = useTranslations("boffmedia.landing.stage")
  const { number: formatNumber, intlLocale } = useFormat()
  const { activity, isLoading: feedLoading, error: feedError } = useSiteActivity(3)
  const { upcoming, error: eventsError, isLoading: eventsLoading, refetch: refetchEvents } = useLandingEvents()
  const { stats } = useSiteStats()
  const places = usePlaces()

  const events = upcoming.slice(0, 3)
  const feed = activity.slice(0, 3).map((a) =>
    a.type === "achievement"
      ? { k: "win", t: t("feedAchievement", { actor: a.actor, name: a.name }), ln: "border-l-ok", tp: "bg-ok" }
      : { k: "join", t: t("feedJoin", { actor: a.actor, name: a.name }), ln: "border-l-signal", tp: "bg-signal" },
  )

  // Real competitor count feeds the lead; drops the clause while stats load so
  // no number is fabricated — and below TV3_STATS_FLOOR too, where a true count
  // undersells the site more than the count-free sentence does.
  const lead =
    stats && stats.participants >= TV3_STATS_FLOOR.participants
      ? t("leadWithParticipants", { count: formatNumber(stats.participants) })
      : t("leadNoParticipants")

  return (
    <TvCP
      id="tv-cp5"
      n="05"
      side="l"
      title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
      lead={lead}
      aside={
        <nav aria-label={t("placesLabel")} className="mt-5">
          <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0">
            {places.map((p) => (
              <li key={p.key}>
                <Link
                  href={p.href}
                  className="group/place inline-flex min-h-11 items-center gap-2 font-display text-15 font-bold uppercase leading-none tracking-text text-txt no-underline transition-colors duration-[140ms] hover:text-[rgba(var(--zr),var(--zg),var(--zb),1)] focus-edge"
                >
                  {t(`places.${p.key}.n`)}
                  <Icon name="arrow" size={13} className="transition-transform duration-[140ms] group-hover/place:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      }
      stage={
        <div className="grid grid-cols-2 gap-4 max-[820px]:grid-cols-1">
          <StagePanel id="tv-events-title" title={t("eventsTitle")}>
            {eventsLoading && events.length === 0 && !eventsError ? (
              <PanelSkeleton label={ts("loading")} rows={3} />
            ) : eventsError ? (
              <PanelState role="alert">
                <p className="m-0 font-body text-14 leading-[1.5] text-txt-muted">{t("eventsError")}</p>
                <Button size="sm" onClick={() => void refetchEvents()}>
                  {ts("retry")}
                </Button>
              </PanelState>
            ) : events.length === 0 ? (
              <PanelState>
                <p className="m-0 max-w-[36ch] font-body text-14 leading-[1.55] text-txt-muted">{t("eventsEmpty")}</p>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <Link href="/calendario" className="inline-flex min-h-11 items-center gap-2 font-display text-15 font-bold uppercase leading-none tracking-text text-txt no-underline transition-colors duration-[140ms] hover:text-[rgba(var(--zr),var(--zg),var(--zb),1)] focus-edge">
                    {t("eventsCalendar")}
                    <Icon name="arrow" size={13} aria-hidden="true" />
                  </Link>
                  <Button href={DISCORD}>{t("ctaDiscord")}</Button>
                </div>
              </PanelState>
            ) : (
              <ul className="m-0 grid list-none p-0">
                {events.map((e) => {
                  const when = new Date(e.startsAt)
                  return (
                    <li key={e.id} className="border-b border-solid border-line last:border-b-0">
                      <Link
                        href={`/eventos/${e.id}`}
                        className="flex min-h-11 items-center gap-4 px-5 py-4 no-underline transition-colors duration-[140ms] hover:bg-panel-2 focus-edge"
                      >
                        <span className="w-12 flex-none text-center">
                          <span className="block font-display text-28 font-extrabold italic leading-none text-[rgba(var(--zr),var(--zg),var(--zb),1)] tabular-nums">
                            {new Intl.DateTimeFormat(intlLocale, { day: "2-digit" }).format(when)}
                          </span>
                          <span className="mt-1 block font-mono text-10 font-semibold uppercase leading-none tracking-caps text-txt-muted">
                            {new Intl.DateTimeFormat(intlLocale, { month: "short" }).format(when)}
                          </span>
                        </span>
                        <span className="flex min-w-0 flex-col gap-1">
                          <b className="truncate font-body text-15 font-semibold text-txt">{e.title}</b>
                          <time className="font-body text-13 text-txt-muted" dateTime={when.toISOString()}>
                            {e.gameName ? `${e.gameName} · ` : ""}
                            {new Intl.DateTimeFormat(intlLocale, { hour: "2-digit", minute: "2-digit" }).format(when)}
                          </time>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </StagePanel>

          <StagePanel id="tv-activity-title" title={t("activityTitle")}>
            {feedLoading && feed.length === 0 && !feedError ? (
              <PanelSkeleton label={ts("loading")} rows={3} />
            ) : feedError ? (
              <PanelState role="alert">
                <p className="m-0 font-body text-14 leading-[1.5] text-txt-muted">{t("activityError")}</p>
              </PanelState>
            ) : feed.length === 0 ? (
              <PanelState>
                <p className="m-0 max-w-[36ch] font-body text-14 leading-[1.55] text-txt-muted">{t("activityEmpty")}</p>
                <Link href="/community" className="inline-flex min-h-11 items-center gap-2 font-display text-15 font-bold uppercase leading-none tracking-text text-txt no-underline transition-colors duration-[140ms] hover:text-[rgba(var(--zr),var(--zg),var(--zb),1)] focus-edge">
                  {t("activityCta")}
                  <Icon name="arrow" size={13} aria-hidden="true" />
                </Link>
              </PanelState>
            ) : (
              <ul className="m-0 grid list-none p-0">
                {feed.map((f, i) => (
                  <li
                    key={i}
                    className={cn("flex items-center gap-3 border-b border-l-2 border-solid border-line px-5 py-4 font-body text-14 font-medium leading-[1.35] text-txt last:border-b-0", f.ln)}
                  >
                    <i className={cn("h-[0.4375rem] w-[0.4375rem] flex-none rounded-full", f.tp)} aria-hidden="true" />
                    {f.t}
                  </li>
                ))}
              </ul>
            )}
          </StagePanel>
        </div>
      }
    >
      <div className={CTA_ROW}>
        <Button variant="pri" iconRight="arrow" href="/community" className={PRI_GLOW}>
          {t("ctaJoin")}
        </Button>
        <Button href={DISCORD}>{t("ctaDiscord")}</Button>
      </div>
    </TvCP>
  )
}
