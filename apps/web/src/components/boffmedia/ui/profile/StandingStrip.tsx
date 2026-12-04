"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import type { PublicStandingEntity } from "@boffmedia/shared"

/**
 * Where a player stands on the global board, as one framed strip that opens
 * /clasificacion. Unranked players get a quiet line instead — the strip never
 * shows a row of zeros pretending to be a standing.
 */
export function StandingStrip({
  standing,
  achievementTotal,
  className,
}: {
  standing: PublicStandingEntity
  /** Catalogue size, for «5 de 60» under the achievements count. */
  achievementTotal?: number | null
  className?: string
}) {
  const t = useTranslations("profile")
  const { number } = useFormat()

  if (standing.rank == null) {
    return (
      <p
        className={cn(
          "flex flex-wrap items-center gap-x-3 gap-y-1 border border-solid border-line border-l-[3px] border-l-line-2 bg-panel px-4 py-3 font-body text-14/[1.4] text-txt-muted",
          className,
        )}
      >
        <Icon name="chart" size={15} className="flex-none text-txt-dim" />
        <span className="font-semibold text-txt">{t("standing.unranked")}</span>
        <span>{t("standing.unrankedLead")}</span>
      </p>
    )
  }

  const cells: { key: string; icon: "bolt" | "shield" | "star"; value: string; label: string; sub?: string }[] = [
    { key: "points", icon: "bolt", value: number(standing.totalPoints), label: t("stats.points") },
    { key: "medals", icon: "shield", value: number(standing.medalCount), label: t("stats.medals") },
    {
      key: "achievements",
      icon: "star",
      value: number(standing.achievementCount),
      label: t("stats.achievements"),
      sub: achievementTotal ? t("stats.ofTotal", { total: number(achievementTotal) }) : undefined,
    },
  ]

  return (
    <Link
      href="/clasificacion"
      className={cn(
        "group grid items-stretch border border-solid border-accent-line bg-panel no-underline [grid-template-columns:auto_1fr_auto] max-[720px]:grid-cols-1",
        "cut-corner cut-corner-edge [--cut-line:var(--accent-line)] transition-[border-color,background] duration-[140ms] hover:border-accent hover:[--cut-line:var(--accent)] focus-edge",
        className,
      )}
    >
      <div className="relative grid content-center gap-1.5 overflow-hidden border-r border-solid border-accent-line bg-[linear-gradient(110deg,var(--accent-soft),transparent_80%)] px-6 py-4 max-[720px]:border-b max-[720px]:border-r-0">
        <Icon name="trophy" size={92} className="pointer-events-none absolute -right-4 -top-3 text-accent opacity-[0.12]" />
        <span className="font-mono text-10/none font-medium uppercase tracking-caps-wide text-txt-muted">{t("stats.rank")}</span>
        <span className="font-display text-54/[0.9] font-extrabold italic text-txt">
          <em className="not-italic text-accent">#</em>
          {number(standing.rank)}
        </span>
        <span className="font-mono text-10/none uppercase tracking-caps text-txt-dim">
          {t("standing.ofRanked", { total: number(standing.totalRanked) })}
        </span>
      </div>

      <dl className="m-0 grid grid-cols-3">
        {cells.map((c) => (
          <div key={c.key} className="grid min-w-0 content-center gap-1.5 border-r border-solid border-line px-5 py-4 last:border-r-0 max-[520px]:px-3">
            <dt className="inline-flex min-w-0 items-center gap-1.5 font-mono text-10/none font-medium uppercase tracking-caps-wide text-txt-muted max-[520px]:tracking-caps">
              <Icon name={c.icon} size={13} className="flex-none text-accent" />
              {c.label}
            </dt>
            <dd className="m-0 font-display text-28/none font-extrabold italic text-txt">
              {c.value}
              {c.sub && <span className="ml-1.5 inline-block font-mono text-10 font-medium not-italic text-txt-dim">{c.sub}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <span className="grid place-items-center border-l border-solid border-line px-5 font-mono text-11 font-semibold uppercase tracking-caps text-accent transition-colors group-hover:text-accent-bright max-[720px]:border-l-0 max-[720px]:border-t max-[720px]:py-3">
        <span className="inline-flex items-center gap-2">
          {t("standing.cta")}
          <Icon name="arrow" size={13} />
        </span>
      </span>
    </Link>
  )
}
