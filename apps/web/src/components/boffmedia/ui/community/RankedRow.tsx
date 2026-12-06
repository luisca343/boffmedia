import * as React from "react"
import { cn } from "@/lib/utils"
import { CAPTION } from "@boffmedia/ui"
import { PlayerChip } from "./PlayerChip"

// One ranked player line, everywhere a standing is shown: the global
// clasificación (full), the Comunidad top-5 and an event's board (compact).
// Rank numeral + PlayerChip + metrics; the podium gets the accent wash and
// the viewer gets the accent rail, so «where am I» reads the same on every page.

export interface RankedMetric {
  key: string
  value: React.ReactNode
  label: string
  /** The metric the list is sorted by — accent value. */
  selected?: boolean
  /** Dropped below 560px so the name keeps its room on a phone. */
  wide?: boolean
}

export interface RankedRowProps {
  /** True standing (1-based). Podium treatment for 1–3. */
  rank: number
  name: string
  handle?: string | null
  avatarUrl?: string | null
  metrics: RankedMetric[]
  /** `full` for the clasificación page, `compact` inside a side panel. */
  variant?: "full" | "compact"
  isYou?: boolean
  youLabel?: string
  /** Second line under the name (e.g. "12 logros · 3 medallas"). */
  sub?: React.ReactNode
  id?: string
  className?: string
}

function isSel(m: Pick<RankedMetric, "selected">): boolean {
  return !!m.selected
}

function Metric({ m, compact }: { m: RankedMetric; compact: boolean }) {
  return (
    <div className={cn("grid gap-1 text-right", compact ? "min-w-[2.75rem]" : "min-w-[3.875rem]", m.wide && "hidden min-[560px]:grid")}>
      <span
        className={cn(
          "font-mono font-semibold leading-none tabular-nums",
          compact ? "text-13" : "text-15",
          isSel(m) ? "text-accent" : "text-txt",
        )}
      >
        {m.value}
      </span>
      <span className={cn("text-txt-dim", CAPTION)}>{m.label}</span>
    </div>
  )
}

/** Column template for the `full` variant. Rank | player | one column per
 *  metric, spread across the row so the numbers line up under a header —
 *  no dead middle. Below 560px only the narrow metrics keep a column; the
 *  `wide` ones move to the line under the name. */
function gridVars(metrics: { wide?: boolean }[]): React.CSSProperties {
  const narrow = metrics.filter((m) => !m.wide).length
  return {
    ["--rk" as string]: `2.75rem minmax(0,2.4fr) repeat(${metrics.length},minmax(4.75rem,1fr))`,
    ["--rk-sm" as string]: `2.25rem minmax(0,1fr) repeat(${narrow},minmax(3.75rem,auto))`,
  }
}

const GRID = "grid [grid-template-columns:var(--rk-sm)] min-[560px]:[grid-template-columns:var(--rk)]"

/** Column header for a `full` ranked list — labels once, not on every row. */
export function RankedHeader({
  rankLabel,
  playerLabel,
  metrics,
  className,
}: {
  rankLabel: string
  playerLabel: string
  metrics: Pick<RankedMetric, "key" | "label" | "selected" | "wide">[]
  className?: string
}) {
  const cell = CAPTION
  return (
    <div
      role="row"
      style={gridVars(metrics)}
      className={cn(GRID, "items-end gap-x-3.5 border-b border-solid border-line px-[1.125rem] pb-2.5 pt-3 sm:gap-x-6", className)}
    >
      <span role="columnheader" className={cn(cell, "text-center text-txt-dim")}>{rankLabel}</span>
      <span role="columnheader" className={cn(cell, "text-txt-dim")}>{playerLabel}</span>
      {metrics.map((m) => (
        <span
          key={m.key}
          role="columnheader"
          aria-sort={isSel(m) ? "descending" : undefined}
          className={cn(
            cell,
            "text-right",
            isSel(m) ? "text-accent" : "text-txt-dim",
            m.wide && "hidden min-[560px]:block",
          )}
        >
          {m.label}
        </span>
      ))}
    </div>
  )
}

export function RankedRow({
  rank,
  name,
  handle,
  avatarUrl,
  metrics,
  variant = "full",
  isYou,
  youLabel,
  sub,
  id,
  className,
}: RankedRowProps) {
  const compact = variant === "compact"
  const podium = rank <= 3
  const rowTone = cn(
    "scroll-mt-[calc(var(--nav-h,64px)_+_1rem)] items-center border-b border-line transition-colors duration-fast last:border-b-0 hover:bg-panel-2",
    podium && "bg-[linear-gradient(90deg,var(--accent-soft),transparent_55%)]",
    isYou && "bg-[color-mix(in_srgb,var(--accent)_12%,var(--panel))] shadow-[inset_3px_0_0_var(--accent)]",
  )
  const rankNum = (
    <span
      role={compact ? undefined : "cell"}
      className={cn(
        "shrink-0 text-center font-display font-extrabold italic leading-none tabular-nums",
        compact ? "w-6 text-18" : "text-24",
        podium || isYou ? "text-accent" : "text-txt-muted",
      )}
    >
      {rank}
    </span>
  )

  if (compact) {
    return (
      <div id={id} className={cn("flex gap-3 px-4 py-2.5", rowTone, className)}>
        {rankNum}
        <PlayerChip name={name} handle={handle} avatarUrl={avatarUrl} sub={sub} size="sm" isYou={isYou} youLabel={youLabel} podium={podium} className="flex-1" />
        <div className="flex flex-none items-center gap-3">
          {metrics.map((m) => (
            <Metric key={m.key} m={m} compact />
          ))}
        </div>
      </div>
    )
  }

  // Full: a grid row under RankedHeader. Wide metrics fold into the name's
  // second line on a phone instead of silently disappearing.
  const folded = metrics.filter((m) => m.wide)
  const phoneSub = folded.length ? (
    <span className="min-[560px]:hidden">{folded.map((m) => `${m.value} ${m.label}`).join(" · ")}</span>
  ) : null
  return (
    <div id={id} role="row" style={gridVars(metrics)} className={cn(GRID, "gap-x-3.5 px-[1.125rem] py-3 sm:gap-x-6", rowTone, className)}>
      {rankNum}
      <span role="cell" className="min-w-0">
        <PlayerChip
          name={name}
          handle={handle}
          avatarUrl={avatarUrl}
          sub={sub ?? phoneSub}
          size="md"
          isYou={isYou}
          youLabel={youLabel}
          podium={podium}
          className="max-w-full"
        />
      </span>
      {metrics.map((m) => (
        <span
          key={m.key}
          role="cell"
          className={cn(
            "text-right font-mono text-15 font-semibold leading-none tabular-nums",
            isSel(m) ? "text-accent" : "text-txt",
            m.wide && "hidden min-[560px]:block",
          )}
        >
          {m.value}
        </span>
      ))}
    </div>
  )
}

