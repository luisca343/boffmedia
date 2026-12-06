"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, CAPTION, CAPTION_11, Empty, ErrorState, Icon, LoadingState, ToolHeader } from "@boffmedia/ui"
import { useGetEvents } from "@/hooks/events/useGetEvents"
import { useFormat } from "@boffmedia/ui/useFormat"
import { EventStatusChip, dayMonth, eventStatus, type EventLike, type EventStatus } from "@/components/boffmedia/ui/events"
import { useTournaments } from "@/hooks/tournaments/useTournaments"
import { TnStatusChip } from "@/components/boffmedia/ui/tournaments/TnStatusChip"
import { tnPhaseOfLife } from "@/components/boffmedia/ui/tournaments/tn-status"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

interface CalItem {
  key: string
  kind: "event" | "tournament"
  href: string
  title: string
  startDate: string | null
  gameName: string | null
  /** Events: the lifecycle the chip is drawn from. Tournaments: unused (see `tnStatus`). */
  status: EventStatus
  /** Tournaments only: the raw API status and flag `TnStatusChip` derives its phase from. */
  tnStatus?: string
  tnRegistrationOpen?: boolean | null
  /** The entry is over: dimmed (still readable, so not the disabled opacity). */
  done: boolean
}

export function CalendarView() {
  const t = useTranslations("calendario")
  const tEv = useTranslations("events")
  const { intlLocale: locale } = useFormat()
  const { events, error, isLoading, refetch } = useGetEvents()
  // Tournaments sit on the same calendar; a failed tournaments fetch leaves the
  // events calendar intact rather than replacing it with an error.
  const { tournaments, isLoading: tnLoading } = useTournaments()

  const groups = React.useMemo(() => {
    const evItems: CalItem[] = ((Array.isArray(events) ? events : []) as EventLike[]).map((e) => ({
      key: `e-${e.id}`,
      kind: "event",
      href: `/eventos/${e.id}`,
      title: e.title,
      startDate: e.startDate ?? null,
      gameName: e.gameName ?? null,
      status: eventStatus(e),
      done: eventStatus(e) === "completed",
    }))
    const tnItems: CalItem[] = tournaments
      .filter((tn) => tn.status !== "draft" && tn.status !== "cancelled")
      .map((tn) => ({
        key: `t-${tn.id}`,
        kind: "tournament",
        href: `/torneos/${tn.slug}`,
        title: tn.name,
        startDate: tn.startDate,
        gameName: tn.gameTitle,
        status: "upcoming",
        tnStatus: tn.status,
        tnRegistrationOpen: tn.registrationOpen,
        done: tnPhaseOfLife(tn.status, tn.registrationOpen) === "completed",
      }))
    // Undated entries have no place on a calendar — they drop out entirely.
    const sorted = [...evItems, ...tnItems]
      .filter((e) => Boolean(e.startDate) && !Number.isNaN(new Date(e.startDate!).getTime()))
      .sort((a, b) => new Date(a.startDate!).getTime() - new Date(b.startDate!).getTime())
    const map = new Map<string, { label: string; items: CalItem[] }>()
    for (const e of sorted) {
      const d = new Date(e.startDate!)
      const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`
      if (!map.has(key)) {
        map.set(key, { label: d.toLocaleDateString(locale, { month: "long", year: "numeric" }), items: [] })
      }
      map.get(key)!.items.push(e)
    }
    return [...map.values()]
  }, [events, tournaments, locale])

  return (
    <PageFrame>
      <ToolHeader className="mb-8" title={t("title")} description={t("lead")} />

      {isLoading || tnLoading ? (
        <LoadingState size="page" />
      ) : error ? (
        <ErrorState title={t("error.title")}>
          <Button icon="refresh" onClick={() => refetch()}>
            {t("error.retry")}
          </Button>
        </ErrorState>
      ) : groups.length === 0 ? (
        <Empty icon="calendar" title={t("empty.title")} description={t("empty.lead")} />
      ) : (
        <div className="grid gap-9">
          {groups.map((g) => (
            <section key={g.label}>
              <div className="mb-4 flex items-center gap-3">
                <h2 className="text-[clamp(1.375rem,3vw,1.875rem)] text-txt">{g.label}</h2>
                <span aria-hidden className="h-px flex-1 bg-line" />
                <span className={cn(CAPTION, "text-txt-dim")}>
                  {t("count", { count: g.items.length })}
                </span>
              </div>
              <div className="grid gap-2.5">
                {g.items.map((e) => {
                  const dm = dayMonth(e.startDate, locale)
                  const tourney = e.kind === "tournament"
                  return (
                    <Link
                      key={e.key}
                      href={e.href}
                      className={cn(
                        "group flex items-center gap-5 border border-solid border-line border-l-4 bg-panel px-5 py-3.5 no-underline cut-corner cut-corner-edge corner-12 focus-inset [--focus-line:var(--accent)] max-[560px]:gap-4 max-[560px]:px-4",
                        tourney ? "border-l-info" : "border-l-accent",
                        "transition-[border-color,background] duration-fast hover:border-accent-line hover:bg-panel-2",
                        e.done && "opacity-70",
                      )}
                    >
                      <div className="flex w-[3.375rem] flex-none flex-col items-center justify-center border-r border-line pr-4">
                        <span className="font-display text-32/none font-extrabold italic text-accent">{dm.d}</span>
                        <span className={cn(CAPTION, "mt-1 text-txt-muted")}>
                          {dm.m}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-20/[1.05] text-txt">{e.title}</h3>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                          {tourney && (
                            <span className={cn(CAPTION, "inline-flex items-center gap-1 border border-solid border-[color-mix(in_srgb,var(--info)_45%,var(--line))] px-1.5 py-[3px] text-info")}>
                              <Icon name="sword" size={10} />
                              {t("tournament")}
                            </span>
                          )}
                          {e.gameName && (
                            <span className={cn(CAPTION_11, "inline-flex items-center gap-1.5 text-txt-muted")}>
                              <Icon name="gamepad" size={12} className="text-txt-dim" />
                              {e.gameName}
                            </span>
                          )}
                        </span>
                      </div>
                      {tourney && e.tnStatus ? (
                        <TnStatusChip status={e.tnStatus} registrationOpen={e.tnRegistrationOpen} className="flex-none max-[560px]:hidden" />
                      ) : (
                        <EventStatusChip status={e.status} label={tEv(`status.${e.status}`)} className="flex-none max-[560px]:hidden" />
                      )}
                      <Icon
                        name="chevronRight"
                        size={16}
                        className="flex-none text-txt-dim transition-[color,transform] duration-fast group-hover:translate-x-1 group-hover:text-accent-bright"
                      />
                    </Link>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </PageFrame>
  )
}
