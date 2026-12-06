"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { CAPTION, CAPTION_11, Icon, Stats } from "@boffmedia/ui"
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

  const cells: { key: string; value: string; label: string; sub?: string }[] = [
    { key: "points", value: number(standing.totalPoints), label: t("stats.points") },
    { key: "medals", value: number(standing.medalCount), label: t("stats.medals") },
    {
      key: "achievements",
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
        "cut-corner cut-corner-edge [--cut-line:var(--accent-line)] transition-[border-color,background] duration-fast hover:border-accent hover:[--cut-line:var(--accent)] focus-edge",
        className,
      )}
    >
      <div className="relative grid content-center gap-1.5 overflow-hidden border-r border-solid border-accent-line bg-[linear-gradient(110deg,var(--accent-soft),transparent_80%)] px-6 py-4 max-[720px]:border-b max-[720px]:border-r-0">
        <Icon name="trophy" size={92} className="pointer-events-none absolute -right-4 -top-3 text-accent opacity-[0.12]" />
        <span className={cn(CAPTION, "text-txt-muted")}>{t("stats.rank")}</span>
        <span className="font-display text-54/[0.9] font-extrabold italic text-txt">
          <em className="not-italic text-accent">#</em>
          {number(standing.rank)}
        </span>
        <span className={cn(CAPTION, "text-txt-dim")}>
          {t("standing.ofRanked", { total: number(standing.totalRanked) })}
        </span>
      </div>

      <div className="flex min-w-0 items-center px-5 py-4 max-[520px]:px-3">
        <Stats
          size="sm"
          className="max-w-full flex-wrap gap-y-2"
          items={cells.map((c) => ({
            n: (
              <>
                {c.value}
                {c.sub && <span className="ml-1.5 inline-block font-mono text-10 font-medium not-italic text-txt-dim">{c.sub}</span>}
              </>
            ),
            l: c.label,
          }))}
        />
      </div>

      <span className={cn(CAPTION_11, "grid place-items-center border-l border-solid border-line px-5 text-accent transition-colors group-hover:text-accent-bright max-[720px]:border-l-0 max-[720px]:border-t max-[720px]:py-3")}>
        <span className="inline-flex items-center gap-2">
          {t("standing.cta")}
          <Icon name="arrow" size={13} />
        </span>
      </span>
    </Link>
  )
}
