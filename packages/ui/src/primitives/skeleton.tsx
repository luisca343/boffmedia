import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"

export interface SkeletonProps {
  w?: number | string
  h?: number | string
  avatar?: boolean
  circle?: boolean
  style?: React.CSSProperties
  className?: string
}

export function Skeleton({ w = "100%", h, avatar, circle, style, className }: SkeletonProps) {
  const av = avatar || circle
  const hh = h != null ? h : av ? w : 14
  return (
    <span
      aria-hidden="true"
      style={{ width: w, height: hh, ...style }}
      className={cn(
        "block flex-none border border-solid border-line",
        "[background:linear-gradient(100deg,var(--panel)_30%,var(--panel-2)_50%,var(--panel)_70%)] [background-size:220%_100%]",
        "animate-[bm-shimmer_1.2s_linear_infinite] motion-reduce:animate-none",
        av && "border-0 cut-seal seal-8",
        className,
      )}
    />
  )
}

// ── Presets ──────────────────────────────────────────────────────────────────
// Skeletons of the layouts the kit actually renders, so a loading view has the
// shape of its result and nothing jumps when the data lands. Each preset is one
// `role="status"` region with a single label; the bars inside are aria-hidden.

const LINE_WIDTHS = ["92%", "100%", "84%", "96%", "70%"]

function Busy({
  label,
  className,
  style,
  children,
}: {
  label?: string
  className?: string
  style?: React.CSSProperties
  children: React.ReactNode
}) {
  const t = useT()
  return (
    <div role="status" aria-busy="true" aria-label={label ?? t("loading")} className={className} style={style}>
      {children}
    </div>
  )
}

export interface SkeletonLinesProps {
  /** Number of text lines. The last one is short, like a real paragraph. */
  lines?: number
  label?: string
  className?: string
}

/** A paragraph of body text. */
export function SkeletonLines({ lines = 3, label, className }: SkeletonLinesProps) {
  return (
    <Busy label={label} className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} h={12} w={i === lines - 1 && lines > 1 ? "58%" : LINE_WIDTHS[i % LINE_WIDTHS.length]} />
      ))}
    </Busy>
  )
}

export interface SkeletonListProps {
  rows?: number
  /** A leading avatar/thumbnail square on each row. */
  avatar?: boolean
  /** A trailing short block on each row (a badge, a count, an action). */
  trailing?: boolean
  label?: string
  className?: string
}

/** Rows of a list or table: title + meta line, optional avatar and trailing cell. */
export function SkeletonList({ rows = 5, avatar, trailing, label, className }: SkeletonListProps) {
  return (
    <Busy label={label} className={cn("flex flex-col", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-solid border-line py-3 last:border-b-0">
          {avatar && <Skeleton avatar w={36} />}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton h={13} w={LINE_WIDTHS[i % LINE_WIDTHS.length] === "100%" ? "62%" : "48%"} />
            <Skeleton h={10} w="32%" />
          </div>
          {trailing && <Skeleton h={22} w={64} />}
        </div>
      ))}
    </Busy>
  )
}

export interface SkeletonCardsProps {
  count?: number
  /** Minimum card width; the grid fills the row with as many as fit. */
  min?: string
  /** Height of the media block at the top of each card. 0 for text-only cards. */
  media?: number
  label?: string
  className?: string
}

/** A grid of cards: media block, title, two lines of meta. */
export function SkeletonCards({ count = 6, min = "15rem", media = 120, label, className }: SkeletonCardsProps) {
  return (
    <Busy
      label={label}
      className={cn("grid gap-[0.875rem]", className)}
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}, 100%), 1fr))` }}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2.5 border border-solid border-line bg-panel p-3">
          {media > 0 && <Skeleton h={media} className="border-0" />}
          <Skeleton h={14} w="70%" />
          <Skeleton h={10} w="90%" />
          <Skeleton h={10} w="45%" />
        </div>
      ))}
    </Busy>
  )
}

export interface SkeletonStackProps {
  rows?: number
  /** Row height: a number is px. */
  h?: number | string
  /** Gap between rows in px. */
  gap?: number
  label?: string
  className?: string
}

/** A stack of equal bars: the shape of a list of cards or rows. */
export function SkeletonStack({ rows = 6, h = 62, gap = 7, label, className }: SkeletonStackProps) {
  return (
    <Busy label={label} className={cn("grid", className)} style={{ gap }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} h={h} />
      ))}
    </Busy>
  )
}
