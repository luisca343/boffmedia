"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import type { PublicEventParticipation, PublicTournamentParticipation } from "@boffmedia/shared"
import { EventStatusChip } from "@/components/boffmedia/ui/events/EventStatusChip"
import { eventStatus } from "@/components/boffmedia/ui/events/events-util"
import { TnStatusChip } from "@/components/boffmedia/ui/tournaments/TnStatusChip"
import { ArtImage } from "@/components/boffmedia/ui/tools/ArtImage"

function useDateRange() {
  const { date } = useFormat()
  return React.useCallback(
    (start: string | null, end: string | null) => {
      const o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }
      const s = start ? date(start, o) : null
      const e = end ? date(end, o) : null
      if (s && e && s !== e) return `${s} — ${e}`
      return s ?? e
    },
    [date],
  )
}

const ROW =
  "group flex min-w-0 items-center gap-3.5 px-4 py-3 no-underline transition-colors duration-[140ms] hover:bg-panel-2 focus-ring"

function Meta({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-11/[1.3] text-txt-muted">
      {children}
    </span>
  )
}

/** Tournaments a profile took part in. A title is an accent-washed row with a trophy seal. */
export function TournamentHistory({ items }: { items: PublicTournamentParticipation[] }) {
  const t = useTranslations("profile")
  const range = useDateRange()
  return (
    <ul className="m-0 grid list-none p-0">
      {items.map((tn) => {
        const when = range(tn.startDate, tn.endDate)
        return (
          <li key={tn.slug} className="border-b border-solid border-line last:border-b-0">
            <Link
              href={`/torneos/${tn.slug}`}
              className={cn(ROW, tn.isChampion && "bg-[linear-gradient(90deg,var(--accent-soft),transparent_70%)] shadow-[inset_3px_0_0_var(--accent)]")}
            >
              <span
                className={cn(
                  "grid h-10 w-10 flex-none place-items-center border border-solid cut-seal cut-seal-edge [--cut:8px]",
                  tn.isChampion
                    ? "border-accent bg-accent-soft text-accent [--cut-line:var(--accent)]"
                    : "border-line-2 bg-panel-2 text-txt-dim [--cut-line:var(--line-2)]",
                )}
              >
                <Icon name="trophy" size={tn.isChampion ? 20 : 17} />
              </span>
              <span className="grid min-w-0 flex-1 gap-1">
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <b className="min-w-0 truncate font-display text-15/[1.15] font-bold uppercase tracking-text text-txt transition-colors group-hover:text-accent-bright">
                    {tn.name}
                  </b>
                  {tn.isChampion && (
                    <span className="inline-flex flex-none items-center gap-1 border border-solid border-accent-line bg-accent-soft px-1.5 py-[3px] font-mono text-9/none font-bold uppercase tracking-caps text-accent-bright">
                      <Icon name="trophy" size={10} />
                      {t("participation.champion")}
                    </span>
                  )}
                </span>
                <Meta>
                  {tn.gameTitle && <span>{tn.gameTitle}</span>}
                  {when && <span>{when}</span>}
                  {tn.entrantStatus === "disqualified" && <span className="text-bad">{t("participation.disqualified")}</span>}
                </Meta>
              </span>
              <TnStatusChip status={tn.status} className="max-[520px]:hidden" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** Events a profile joined, with what they scored there. */
export function EventHistory({ items }: { items: PublicEventParticipation[] }) {
  const t = useTranslations("profile")
  const tEv = useTranslations("events")
  const { number } = useFormat()
  const range = useDateRange()
  return (
    <ul className="m-0 grid list-none p-0">
      {items.map((ev) => {
        const when = range(ev.startDate, ev.endDate)
        const st = eventStatus({ id: ev.id, title: ev.name, status: ev.status, startDate: ev.startDate, endDate: ev.endDate })
        return (
          <li key={ev.id} className="border-b border-solid border-line last:border-b-0">
            <Link href={`/eventos/${ev.id}`} className={ROW}>
              <span className="relative grid h-10 w-10 flex-none place-items-center overflow-hidden border border-solid border-line-2 bg-panel-2 text-txt-dim cut-seal cut-seal-edge [--cut-line:var(--line-2)] [--cut:8px]">
                <ArtImage src={ev.icon} alt="" sizes="40px" className="h-full w-full" fallback={<Icon name="calendar" size={17} />} />
              </span>
              <span className="grid min-w-0 flex-1 gap-1">
                <b className="min-w-0 truncate font-display text-15/[1.15] font-bold uppercase tracking-text text-txt transition-colors group-hover:text-accent-bright">
                  {ev.name}
                </b>
                <Meta>
                  <EventStatusChip status={st} label={tEv(`status.${st}`)} sm />
                  {ev.gameName && <span>{ev.gameName}</span>}
                  {when && <span>{when}</span>}
                </Meta>
              </span>
              <span className="grid flex-none justify-items-end gap-1 text-right">
                <span className={cn("font-display text-20/none font-extrabold italic", ev.points > 0 ? "text-accent" : "text-txt-dim")}>
                  {number(ev.points)}
                </span>
                <span className="font-mono text-9/none uppercase tracking-caps-wide text-txt-dim">{t("participation.points")}</span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
