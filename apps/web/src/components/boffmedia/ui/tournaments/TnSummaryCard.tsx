"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { CAPTION, Icon } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import type { TournamentSummaryApi } from "@/services/api/boffmedia/tournamentsService"
import { TnStatusChip } from "./TnStatusChip"
import { tnPhaseOfLife } from "./tn-status"
import { TnFormatBadge } from "./TnEntrant"

// One tournament at a glance: status as text, format, name, game, when, how
// full, champion. Shared by /torneos and the event page's «Torneos» section,
// so a tournament looks the same wherever you discover it.
export function TnSummaryCard({ tn, className }: { tn: TournamentSummaryApi; className?: string }) {
  const t = useTranslations("torneos")
  const { date } = useFormat()
  const phase = tnPhaseOfLife(tn.status, tn.registrationOpen)
  const hot = phase === "live" || phase === "registration"
  const d = (iso: string | null) => (iso ? date(iso, { day: "numeric", month: "short", year: "numeric" }) : null)
  const start = d(tn.startDate)
  // Older API builds omit the deadline; then the start date carries «when».
  const deadline = phase === "registration" ? d(tn.entryDeadline ?? null) : null
  const end = d(tn.endDate)

  // One line that says WHEN, phrased for where the tournament is in its life —
  // two tournaments with the same name are told apart by it (and the game).
  const when =
    phase === "completed"
      ? end
        ? t("listing.endedOn", { date: end })
        : start
      : phase === "live"
        ? start
          ? t("listing.startedOn", { date: start })
          : null
        : start
          ? t("detail.startsOn", { date: start })
          : null

  return (
    <Link
      href={`/torneos/${tn.slug}`}
      className={cn(
        className,
        "group relative isolate grid content-start gap-3 overflow-hidden border border-solid bg-panel p-4 no-underline",
        "cut-corner cut-corner-edge transition-[border-color,background] duration-fast focus-edge",
        hot
          ? "border-accent-line border-l-[3px] border-l-accent [--cut-line:var(--accent-line)] bg-[linear-gradient(100deg,var(--accent-soft),var(--panel)_55%)] hover:border-accent hover:[--cut-line:var(--accent)]"
          : "border-line [--cut-line:var(--line)] hover:border-line-2 hover:bg-panel-2 hover:[--cut-line:var(--line-2)]",
      )}
    >
      <Icon
        name="trophy"
        size={132}
        aria-hidden
        className={cn(
          "pointer-events-none absolute -bottom-6 -right-5 z-local-0",
          tn.championName ? "text-accent opacity-[0.12]" : "text-line-2 opacity-40",
        )}
      />
      <div className="relative z-local-1 flex flex-wrap items-center gap-2">
        <TnStatusChip status={tn.status} registrationOpen={tn.registrationOpen} />
        {tn.phaseNames && tn.phaseNames.length > 1
          ? <span className="font-mono text-11 text-txt-muted">{tn.phaseNames.join(" → ")}</span>
          : <TnFormatBadge format={tn.format} size="sm" />}
      </div>

      <h3 className="relative z-local-1 font-display text-20/[1.05] font-extrabold uppercase italic tracking-text text-txt transition-colors [overflow-wrap:anywhere] group-hover:text-accent-bright">
        {tn.name}
      </h3>

      <div className="relative z-local-1 grid gap-1.5 font-mono text-11/[1.3] text-txt-muted">
        {tn.gameTitle && (
          <span className="inline-flex items-center gap-1.5">
            <Icon name="gamepad" size={12} className="flex-none text-accent" />
            {tn.gameTitle}
          </span>
        )}
        {deadline && (
          <span className="inline-flex items-center gap-1.5 text-accent-bright">
            <Icon name="clock" size={12} className="flex-none text-accent" />
            {t("detail.registrationDeadline", { date: deadline })}
          </span>
        )}
        {when && (
          <span className="inline-flex items-center gap-1.5">
            <Icon name="calendar" size={12} className="flex-none text-accent" />
            {when}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Icon name="users" size={12} className="flex-none text-accent" />
          {tn.maxParticipants
            ? t("listing.playersOf", { count: tn.participantCount, max: tn.maxParticipants })
            : t("listing.players", { count: tn.participantCount })}
        </span>
      </div>

      {tn.championName && (
        <span className="relative z-local-1 inline-flex w-fit max-w-full items-center gap-2 border border-solid border-accent-line bg-accent-soft px-2.5 py-1.5 cut-tag cut-tag-edge chamfer-8 [--cut-line:var(--accent-line)]">
          <Icon name="trophy" size={13} className="flex-none text-accent-bright" />
          <span className={cn(CAPTION, "text-txt-muted")}>{t("detail.champion")}</span>
          <b className="min-w-0 truncate font-display text-13/none font-bold uppercase tracking-text text-txt">{tn.championName}</b>
        </span>
      )}
    </Link>
  )
}
