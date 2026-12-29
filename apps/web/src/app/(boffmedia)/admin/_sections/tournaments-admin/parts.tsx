"use client"

import type { ReactNode } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Button, Icon, StatusTag, type IconName } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { tnPhaseOfLife } from "@/components/boffmedia/ui/tournaments/tn-status"
import type { TnAdvanceRuleApi, TnMatchApi } from "@/services/api/boffmedia/tournamentsService"
import { TOURNAMENT_TAG, UNKNOWN_TAG } from "../../_components/ui/av-status"

/** A titled block of a screen: a heading and a rule, never a box. */
export function Group({
  title,
  hint,
  aside,
  children,
  className,
}: {
  title: ReactNode
  hint?: ReactNode
  /** What acts on the whole block, at the right of its heading. */
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-solid border-line-2 pb-2.5">
        <div className="min-w-0">
          <h3 className="font-display text-22 font-bold normal-case not-italic leading-tight text-txt">{title}</h3>
          {hint && <p className="mt-1 font-body text-13 leading-snug text-txt-muted">{hint}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** One line of a block: what it is, how it stands, and what changes it. */
export function Row({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-b border-solid border-line py-3 last:border-b-0">
      <TwoLines title={title} sub={sub} className="flex-1" />
      {children}
    </div>
  )
}

export function TwoLines({ title, sub, className }: { title: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <span className={cn("block min-w-0", className)}>
      <span className="block font-body text-14 font-semibold leading-snug text-txt">{title}</span>
      {sub && <span className="mt-0.5 block font-body text-13 leading-snug text-txt-muted">{sub}</span>}
    </span>
  )
}

/** Status of a tournament. Sign-ups closed before the start is its own state. */
export function TournamentTag({ status, registrationOpen }: { status: string; registrationOpen: boolean }) {
  const t = useTranslations("tournaments")
  const life = tnPhaseOfLife(status, registrationOpen)
  return <StatusTag {...(TOURNAMENT_TAG[life] ?? UNKNOWN_TAG)}>{t(`statusLabel.${life}`)}</StatusTag>
}

/** "Hoy, 18:00" for today, "9 ene 2027" otherwise, null without a date. */
export function useTournamentDate() {
  const locale = useLocale()
  const t = useTranslations("tournaments")
  return (iso: string | null | undefined, opts?: { time?: boolean }): string | null => {
    const d = iso ? new Date(iso) : null
    if (!d || isNaN(d.getTime())) return null
    const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(d)
    if (d.toDateString() === new Date().toDateString()) return t("todayAt", { time })
    const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(d)
    return opts?.time ? `${day}, ${time}` : day
  }
}

/** Who goes through at the end of a phase, in words. */
export function useAdvanceText() {
  const t = useTranslations("tournaments.advanceText")
  return (rule: TnAdvanceRuleApi, perGroup?: boolean): string => {
    const count = rule.count ?? 0
    const losses = rule.maxLosses ?? 0
    if (perGroup) return t("perGroup", { count })
    switch (rule.type) {
      case "record": return t("record", { losses })
      case "top_n": return t("topN", { count })
      case "min_points":return t("minPoints",{count})
      case "asymmetric":return t("asymmetric",{count})
      case "top_or_record": return t("topOrRecord", { count, losses })
      default: return t("all")
    }
  }
}

const ELIMINATION_NAMES = ["final", "semis", "quarters", "eighths"] as const

/** Names a match's round. Winners' rounds count back from the final, so it needs them all. */
export function useRoundLabel(matches: TnMatchApi[]) {
  const t = useTranslations("tournaments.roundLabel")
  const lastWinners = Math.max(0, ...matches.filter((m) => m.bracket === "winners").map((m) => m.roundNumber))
  return (m: TnMatchApi): string => {
    const n = m.roundNumber
    switch (m.bracket) {
      case "grand": return t("grand")
      case "losers": return t("losers", { n })
      case "swiss": return t("swiss", { n })
      case "winners": {
        const name = ELIMINATION_NAMES[lastWinners - n]
        return name ? t(name) : t("swiss", { n })
      }
      default: return t("league", { n })
    }
  }
}

/**
 * A match someone is waiting on staff for. It opens the match page, which is
 * where an admin can read the chat and settle it.
 */
export function useMatchAttention(slug: string, matches: TnMatchApi[]) {
  const t = useTranslations("tournaments")
  const roundLabel = useRoundLabel(matches)
  return (m: TnMatchApi) => {
    const disputed = m.proposalState === "disputed"
    return {
      id: m.id,
      tone: disputed ? ("error" as const) : ("warning" as const),
      text: (
        <AttentionText
          title={t(disputed ? "attention.disputedMatch" : "attention.judgeMatch", {
            a: m.top?.name ?? "—",
            b: m.bot?.name ?? "—",
          })}
          sub={t("roundTable", { round: roundLabel(m), table: m.position + 1 })}
          action={
            <Button size="sm" href={`/torneos/${slug}/partida/${m.id}`} target="_blank" rel="noreferrer">
              {disputed ? t("attention.go.settle") : t("attention.go.openMatch")}
            </Button>
          }
        />
      ),
    }
  }
}

export function AttentionText({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <span className="flex items-center gap-4 max-sm:flex-wrap max-sm:gap-y-2">
      <TwoLines title={title} sub={sub} className="flex-1 max-sm:basis-full" />
      {action && <span className="shrink-0">{action}</span>}
    </span>
  )
}

export function MetaIcon({ name }: { name: IconName }) {
  return <Icon name={name} size={14} aria-hidden className="text-txt-dim" />
}
