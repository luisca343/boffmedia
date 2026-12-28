import * as React from "react"
import { cn } from "@/lib/utils"
import { useTranslations } from "next-intl"
import {
  Banner,
  Button,
  CAPTION_11,
  Icon,
  IconButton,
  Menu,
  type MenuItem,
  type IconButtonProps,
  StatusTag,
  TONE_STYLE,
  type IconName,
  type Tone,
} from "@boffmedia/ui"

/**
 * The small `av-*` pieces every admin section shares: states, row actions, the
 * identity cell, alerts, progress and dates. The layout is in `av-frame.tsx`.
 * Orange is for the main action and for what is running now.
 */

/* ---- state icon ------------------------------------------------------------ */

/**
 * A state said with a glyph instead of a pill: the label lives in the tooltip
 * and the accessible name. For the NORMAL state of a row or a place; something
 * that needs attention says it in words with StatusTag.
 */
export function AvStateIcon({
  icon,
  label,
  tone = "neutral",
  size = 16,
  className,
}: {
  icon: IconName
  label: string
  tone?: Tone
  size?: number
  className?: string
}) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn("inline-grid shrink-0 place-items-center", TONE_STYLE[tone].fg, className)}
    >
      <Icon name={icon} size={size} aria-hidden />
    </span>
  )
}

/* ---- row actions ----------------------------------------------------------- */

/**
 * An icon action on a row or a header: quiet, and grown to a 44px target on a
 * phone. Keep the order edit, copy, delete, more, so the hand learns it.
 */
export function AvAction({ className, ...props }: Omit<IconButtonProps, "variant" | "size" | "voice">) {
  return (
    <IconButton
      variant="ghost"
      size="sm"
      voice="quiet"
      // Without a fill the focus edge would paint the whole box over the glyph.
      className={cn("focus-visible:[--cut-fill:var(--panel-2)] max-md:size-11", className)}
      {...props}
    />
  )
}

/** The actions of one row, at its right edge. */
export function AvRowActions({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center justify-end gap-0.5">{children}</div>
}

/** The rest of a row's or a record's actions, behind the three dots. */
export function AvMoreMenu({ items, label }: { items: MenuItem[]; label?: string }) {
  const t = useTranslations("admin.crud")
  return <Menu align="end" items={items} trigger={<AvAction name="more" aria-label={label ?? t("moreActions")} />} />
}

/* ---- identity cell --------------------------------------------------------- */

/** What a row is about: a picture or glyph, its name and one quiet line. */
export function AvCell({
  image,
  icon,
  title,
  sub,
  className,
}: {
  /** Picture URL; falls back to `icon`. */
  image?: string | null
  icon?: IconName
  title: React.ReactNode
  sub?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3 py-2", className)}>
      {(image || icon) && (
        <span className="grid size-9 shrink-0 place-items-center overflow-hidden bg-panel-2 text-txt-muted">
          {image ? (
            <img src={image} alt="" className="size-full object-cover" />
          ) : (
            icon && <Icon name={icon} size={16} aria-hidden />
          )}
        </span>
      )}
      <span className="block min-w-0">
        <span className="block font-body text-14 font-semibold leading-snug text-txt">{title}</span>
        {sub && <span className="block truncate font-body text-13 font-normal leading-snug text-txt-dim">{sub}</span>}
      </span>
    </div>
  )
}

/* ---- alert ----------------------------------------------------------------- */

export function AvAlert({
  tone = "info",
  title,
  children,
  icon,
  className,
}: {
  tone?: "info" | "ok" | "warn" | "bad"
  title?: React.ReactNode
  children?: React.ReactNode
  icon?: IconName
  className?: string
}) {
  return (
    <Banner tone={tone} title={title} icon={icon} className={className}>
      {children}
    </Banner>
  )
}

/* ---- view link -------------------------------------------------------------- */

/**
 * Link to the public page of an entity, opened in a new tab.
 * Header form: a ghost Button (same grammar as the "back to list" button it
 * sits beside). Compact form: an icon-only box for table-row action clusters.
 */
export function AvViewLink({
  href,
  label,
  className,
  compact,
  "aria-label": ariaLabel,
}: {
  href: string
  label?: React.ReactNode
  className?: string
  /** Compact icon-button style for table rows. */
  compact?: boolean
  "aria-label"?: string
}) {
  const tCrud = useTranslations("admin.crud")
  const text = label ?? tCrud("viewPage")
  const a11y = ariaLabel ?? (typeof text === "string" ? text : undefined)
  if (compact) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        title={a11y}
        aria-label={a11y}
        className={cn(
          "inline-flex size-control-sm items-center justify-center text-txt-muted transition-colors duration-fast hover:text-txt focus-ring max-md:size-11",
          className,
        )}
      >
        <Icon name="external" size={15} />
      </a>
    )
  }

  return (
    <Button
      size="sm"
      variant="ghost"
      iconRight="external"
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={a11y}
      className={className}
    >
      {text}
    </Button>
  )
}

/* ---- attention list -------------------------------------------------------- */

export type AvAttentionTone = "error" | "warning" | "info"

export interface AvAttentionItem {
  id: React.Key
  tone: AvAttentionTone
  text: React.ReactNode
  /** Where fixing it starts. Rendered as a ghost button on the row. */
  action?: { label: React.ReactNode; onClick: () => void }
}

const ATTENTION_TONE: Record<AvAttentionTone, { icon: IconName; tone: Tone }> = {
  error: { icon: "alert", tone: "bad" },
  warning: { icon: "alert", tone: "warn" },
  info: { icon: "info", tone: "info" },
}

/**
 * Things that need a human, each with the one click that starts fixing it.
 * An empty list is a result too, so it says so instead of rendering nothing.
 */
export function AvAttention({
  items,
  empty,
  className,
}: {
  items: AvAttentionItem[]
  /** Shown when there is nothing to do. */
  empty: React.ReactNode
  className?: string
}) {
  if (items.length === 0) {
    return (
      <div className={cn("flex items-center gap-3 py-2.5", className)}>
        <Icon name="check" size={15} className="shrink-0 text-ok" />
        <span className="font-body text-13 leading-[1.4] text-txt-muted">{empty}</span>
      </div>
    )
  }
  return (
    <ul className={cn("m-0 list-none p-0", className)}>
      {items.map((it) => {
        const tone = ATTENTION_TONE[it.tone]
        return (
          <li key={it.id} className="flex items-center gap-3 border-b border-dashed border-line py-2.5 last:border-b-0">
            <Icon name={tone.icon} size={15} className={cn("shrink-0", TONE_STYLE[tone.tone].fg)} />
            <span className="min-w-0 flex-1 font-body text-13 leading-[1.4] text-txt">{it.text}</span>
            {it.action && (
              <button
                type="button"
                onClick={it.action.onClick}
                className={cn(CAPTION_11, "inline-flex min-h-6 shrink-0 items-center text-accent transition-opacity duration-fast hover:opacity-70 focus-ring")}
              >
                {it.action.label}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/* ---- progress bar ---------------------------------------------------------- */

export function AvProgressBar({
  value,
  max = 100,
  tone = "accent",
  label,
  className,
}: {
  value: number
  max?: number
  tone?: Tone
  label?: React.ReactNode
  className?: string
}) {
  const pct = Math.min(100, Math.max(0, max > 0 ? (value / max) * 100 : 0))

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex-1 h-1.5 overflow-hidden border border-solid border-line bg-panel-2">
        <div
          className={cn("h-full transition-[width] duration-med", TONE_STYLE[tone].bar)}
          style={{ width: `${pct}%` }}
        />
      </div>
      {label && <span className={cn(CAPTION_11, "flex-none text-right text-txt-dim tabular-nums")}>{label}</span>}
    </div>
  )
}

/* ---- job status ------------------------------------------------------------ */

export type AvJobStatus = "idle" | "queued" | "running" | "done" | "error" | "cancelled"

const JOB_TAG: Record<AvJobStatus, { icon: IconName; tone: Tone }> = {
  idle: { icon: "moon", tone: "neutral" },
  queued: { icon: "clock", tone: "neutral" },
  running: { icon: "refresh", tone: "accent" },
  done: { icon: "check", tone: "neutral" },
  error: { icon: "alert", tone: "bad" },
  cancelled: { icon: "x", tone: "neutral" },
}

/** Where a background job stands. Only one that is running or broken is coloured. */
export function AvJobStatusTag({ status, label }: { status: AvJobStatus; label?: React.ReactNode }) {
  const t = useTranslations("admin.job")
  return <StatusTag {...JOB_TAG[status]}>{label ?? t(`status.${status}`)}</StatusTag>
}

/* ---- date formatter -------------------------------------------------------- */

export function formatAdminDate(value: string | number | Date | null | undefined, opts?: { time?: boolean }): string {
  if (!value) return "—"

  try {
    const date = typeof value === "string" ? new Date(value) : typeof value === "number" ? new Date(value) : value
    if (isNaN(date.getTime())) return "—"

    if (opts?.time) {
      return new Intl.DateTimeFormat(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(date)
    }

    return new Intl.DateTimeFormat(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date)
  } catch {
    return "—"
  }
}

/* ---- polling hook ---------------------------------------------------------- */

export { usePolling } from "../hooks/usePolling"
