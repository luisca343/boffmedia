"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Empty, ErrorState, Icon, Spinner, ToolHeader } from "@boffmedia/ui"
import { useGetEvents } from "@/hooks/events/useGetEvents"
import { useFormat } from "@boffmedia/ui/useFormat"
import { EventStatusChip, dayMonth, eventStatus, type EventLike, type EventStatus } from "@/components/boffmedia/ui/events"
import { useTournaments } from "@/hooks/tournaments/useTournaments"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

interface CalItem {
  key: string
  kind: "event" | "tournament"
  href: string
  title: string
  startDate: string | null
  gameName: string | null
  status: EventStatus
}

/** Tournament lifecycle → the calendar's three event states. */
const TN_STATUS: Record<string, EventStatus> = { live: "active", registration: "upcoming", completed: "completed" }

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
        status: TN_STATUS[tn.status] ?? "upcoming",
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
      <ToolHeader className="mb-8" title={t("title")} sub={t("lead")} />

      {isLoading || tnLoading ? (
        <div className="grid min-h-[40vh] place-items-center">
          <Spinner />
        </div>
      ) : error ? (
        <ErrorState title={t("error.title")}>
          <Button icon="refresh" onClick={() => refetch()}>
            {t("error.retry")}
          </Button>
        </ErrorState>
      ) : groups.length === 0 ? (
        <Empty icon="calendar" title={t("empty.title")} lead={t("empty.lead")} />
      ) : (
        <div className="grid gap-9">
          {groups.map((g) => (
            <section key={g.label}>
              <div className="mb-4 flex items-center gap-3">
                <h2 className="text-[clamp(1.375rem,3vw,1.875rem)] text-txt">{g.label}</h2>
                <span aria-hidden className="h-px flex-1 bg-line" />
                <span className="font-mono text-10 font-medium uppercase tracking-caps-wide text-txt-dim">
                  {t("count", { count: g.items.length })}
                </span>
              </div>
              <div className="grid gap-2.5">
                {g.items.map((e) => {
                  const dm = dayMonth(e.startDate, locale)
                  const status = e.status
                  const tourney = e.kind === "tournament"
                  return (
                    <Link
                      key={e.key}
                      href={e.href}
                      className={cn(
                        "group flex items-center gap-5 border border-solid border-line border-l-4 bg-panel px-5 py-3.5 no-underline cut-tag cut-tag-edge focus-edge max-[560px]:gap-4 max-[560px]:px-4",
                        tourney ? "border-l-signal" : "border-l-accent",
                        "transition-[border-color,background] duration-[140ms] hover:border-accent-line hover:bg-panel-2",
                        status === "completed" && "opacity-70",
                      )}
                    >
                      <div className="flex w-[3.375rem] flex-none flex-col items-center justify-center border-r border-line pr-4">
                        <span className="font-display text-32/none font-extrabold italic text-accent">{dm.d}</span>
                        <span className="mt-1 font-mono text-9/none font-semibold uppercase tracking-caps-wide text-txt-muted">
                          {dm.m}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-20/[1.05] text-txt">{e.title}</h3>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                          {tourney && (
                            <span className="inline-flex items-center gap-1 border border-solid border-[color-mix(in_srgb,var(--signal)_45%,var(--line))] px-1.5 py-[3px] font-mono text-9/none font-semibold uppercase tracking-caps text-signal">
                              <Icon name="sword" size={10} />
                              {t("tournament")}
                            </span>
                          )}
                          {e.gameName && (
                            <span className="inline-flex items-center gap-1.5 font-mono text-11/none font-medium uppercase tracking-display text-txt-muted">
                              <Icon name="gamepad" size={12} className="text-txt-dim" />
                              {e.gameName}
                            </span>
                          )}
                        </span>
                      </div>
                      <EventStatusChip status={status} label={tEv(`status.${status}`)} className="flex-none max-[560px]:hidden" />
                      <Icon
                        name="chevronRight"
                        size={16}
                        className="flex-none text-txt-dim transition-[color,transform] duration-[140ms] group-hover:translate-x-1 group-hover:text-accent-bright"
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
