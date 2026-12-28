import * as React from "react"
import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"
import { useTranslations } from "next-intl"
import {
  Badge,
  Banner,
  Button,
  CAPTION,
  CAPTION_11,
  DISPLAY_VOICE,
  Icon,
  Panel,
  IconButton,
  Menu,
  type MenuItem,
  type IconButtonProps,
  StatChip,
  StatusTag,
  TONE_STYLE,
  Toggle,
  type IconName,
  type Tone,
} from "@boffmedia/ui"

/**
 * Admin «Señal» kit — the `av-*` broadcast control-room vocabulary on Tailwind
 * + v3 tokens. Dense panels, diagonal cuts, mono data, orange as the live
 * signal. Shared across every admin section.
 */

/* ---- section head ---------------------------------------------------------- */

export function AvSectionHead({
  title,
  description,
  actions,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className={cn("mb-5", actions && "flex items-start justify-between gap-[1.125rem] flex-wrap")}>
      <div className="min-w-0">
        <h2 className={cn(DISPLAY_VOICE, "not-italic text-28 md:text-32")}>{title}</h2>
        {description && (
          <p className="mt-2 text-txt-muted max-w-[74ch] text-15 leading-[1.5] text-pretty">{description}</p>
        )}
      </div>
      {actions && <div className="flex gap-2 shrink-0 flex-wrap">{actions}</div>}
    </div>
  )
}

/* ---- dense panel ----------------------------------------------------------- */

export interface AvPanelProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  title?: React.ReactNode
  icon?: IconName
  aside?: React.ReactNode
  flush?: boolean
  bodyClassName?: string
}

export function AvPanel({ title, icon, aside, flush, className, bodyClassName, children, ...rest }: AvPanelProps) {
  return (
    <Panel
      title={title}
      media={icon && <Icon name={icon} size={16} className="text-accent" aria-hidden />}
      aside={aside}
      bodyClassName={cn(flush ? "px-4 py-1.5" : "p-4", bodyClassName)}
      className={cn("mb-[1.125rem]", className)}
      {...rest}
    >
      {children}
    </Panel>
  )
}

/* ---- KPI cards ------------------------------------------------------------- */

export function AvKpis({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid gap-3 mb-[1.125rem] [grid-template-columns:repeat(auto-fill,minmax(11.5rem,1fr))]",
        className,
      )}
    >
      {children}
    </div>
  )
}

export function AvKpi({
  label,
  value,
  live,
  foot,
}: {
  label: React.ReactNode
  value: React.ReactNode
  /** Kept so call sites compile; ignored (StatChip shows an icon only at size sm). */
  icon?: IconName
  live?: boolean
  foot?: React.ReactNode
}) {
  return (
    <StatChip
      size="md"
      tone={live ? "accent" : "neutral"}
      value={value}
      label={label}
      delta={foot ? <span className="mt-1 flex flex-wrap items-center gap-2">{foot}</span> : undefined}
      className="min-w-0"
    />
  )
}

/* ---- pill ------------------------------------------------------------------ */

export function AvPill({
  tone = "neutral",
  icon,
  children,
  className,
}: {
  tone?: Tone
  icon?: IconName
  children: React.ReactNode
  className?: string
}) {
  return (
    <Badge tone={tone} className={className}>
      {icon && <Icon name={icon} size={12} aria-hidden />}
      {children}
    </Badge>
  )
}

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

/* ---- live dot -------------------------------------------------------------- */

export function AvLiveDot({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block w-[0.4375rem] h-[0.4375rem] rounded-full bg-ok",
        "animate-[bm-pulse_1.8s_ease-out_infinite] motion-reduce:animate-none",
        className,
      )}
    />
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

/* ---- inline metric grid ---------------------------------------------------- */

export function AvMetrics({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(5.75rem,1fr))]", className)}>
      {children}
    </div>
  )
}

export function AvMetric({
  value,
  label,
  tone,
}: {
  value: React.ReactNode
  label: React.ReactNode
  tone?: "accent" | "ok" | "bad"
}) {
  return <StatChip size="sm" tone={tone ?? "neutral"} value={value} label={label} />
}

/* ---- switch row ------------------------------------------------------------ */

/**
 * A window an operator opens and closes — registration, check-in, invites.
 * The reading is the point: a button labelled "Cerrar" is a claim about state,
 * and when that claim was wrong there was nowhere to notice it. Here the state
 * is printed beside the control that flips it.
 */
export function AvSwitchRow({
  label,
  checked,
  reading,
  description,
  action,
  onChange,
  className,
}: {
  label: React.ReactNode
  checked: boolean
  /** What the switch currently reads — "Abierta", "Cerrado", "12 restantes". */
  reading: React.ReactNode
  description?: React.ReactNode
  /** The control that changes it, on the `sm` chassis. */
  action?: React.ReactNode
  /** When given, the row also renders a Toggle that calls it. */
  onChange?: (checked: boolean) => void
  className?: string
}) {
  return (
    <div className={cn("flex items-center gap-3 border-b border-dashed border-line py-2.5 last:border-b-0", className)}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn("h-[0.4375rem] w-[0.4375rem] flex-none rounded-full", checked ? "bg-ok" : "bg-line-2")} />
          <span className={cn(CAPTION_11, "text-txt")}>{label}</span>
          <span className={cn(CAPTION, checked ? "text-ok" : "text-txt-dim")}>{reading}</span>
        </div>
        {description && <p className="m-0 mt-0.5 font-body text-12 leading-[1.4] text-txt-dim">{description}</p>}
      </div>
      {action}
      {onChange && (
        <Toggle
          checked={checked}
          onChange={onChange}
          aria-label={typeof label === "string" ? label : undefined}
        />
      )}
    </div>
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

/* ---- sticky action bar ----------------------------------------------------- */

export function AvStickyBar({
  open,
  children,
  className,
}: {
  open: boolean
  children: React.ReactNode
  className?: string
}) {
  const [target, setTarget] = React.useState<HTMLElement | null>(null)

  React.useEffect(() => {
    setTarget(document.body)
  }, [])

  if (!open || !target) return null

  return createPortal(
    <div className={cn("fixed inset-x-0 bottom-0 z-drawer border-t border-solid border-line-2 bg-[color-mix(in_srgb,var(--panel)_96%,transparent)] backdrop-blur", className)}>
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-4 px-4 py-3">{children}</div>
    </div>,
    target,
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

export function AvJobPanel({
  title,
  description,
  status,
  progress,
  actions,
  meta,
  children,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  status: AvJobStatus
  progress?: { value: number; max?: number; label?: React.ReactNode }
  actions?: React.ReactNode
  meta?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <AvPanel
      title={title}
      aside={<AvJobStatusTag status={status} />}
      className={className}
      bodyClassName="flex flex-col gap-4"
    >
      {description && <p className="text-13 text-txt-muted">{description}</p>}

      {progress && (
        <AvProgressBar
          value={progress.value}
          max={progress.max}
          tone={status === "done" ? "ok" : status === "error" ? "bad" : "accent"}
          label={progress.label}
        />
      )}

      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}

      {meta && <AvMetrics>{meta}</AvMetrics>}

      {children}
    </AvPanel>
  )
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
