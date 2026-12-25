"use client"

import * as React from "react"
import { cn, Icon, type IconName } from "@boffmedia/ui"
import { MewGlyph } from "./paper"

/**
 * The board's controls: ink-framed buttons, hand-lettered tabs, luggage-tag
 * chips, the search field and the paper states. Host-agnostic and shared by the
 * codex and the builder.
 *
 * Mewgenics intentionally has a stronger visual language than the global
 * primitives, but it still needs one vocabulary for actions, tags and focus.
 * The focus ring is the skin's (`.mp :focus-visible`), so no control adds one.
 */

export interface MewButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName
  /** `paper` is the default action, `mustard` the one that matters most here,
   *  `ink` closes a sheet with a jump elsewhere. */
  variant?: "paper" | "mustard" | "ink" | "danger"
  size?: "sm" | "md"
  selected?: boolean
}

const BUTTON: Record<NonNullable<MewButtonProps["variant"]>, string> = { paper: "mp-q", mustard: "", ink: "mp-ink", danger: "mp-danger" }

/** The same recipe for things that must not be a `<button>` (screen links). */
export const mewButtonClass = (variant: NonNullable<MewButtonProps["variant"]> = "paper", size: "sm" | "md" = "md") =>
  cn("mp-btn", BUTTON[variant], size === "sm" && "mp-sm")

export function MewButton({ icon, variant = "paper", size = "md", selected, className, children, ...props }: MewButtonProps) {
  return (
    <button type="button" aria-pressed={selected} {...props} className={cn(mewButtonClass(variant, size), selected && "mp-on", className)}>
      {icon && <Icon name={icon} size={16} aria-hidden />}
      {children}
    </button>
  )
}

export interface MewIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName
  label: string
  selected?: boolean
  /** On the ground or a spotlight by default; `paper` when it sits on a sheet. */
  tone?: "dark" | "paper"
}

export function MewIconButton({ icon, label, selected, tone = "dark", className, ...props }: MewIconButtonProps) {
  return (
    <button
      type="button"
      {...props}
      aria-label={props["aria-label"] ?? label}
      title={props.title ?? label}
      aria-pressed={props["aria-pressed"] ?? (selected || undefined)}
      className={cn("mp-ibtn", tone === "paper" && "mp-ibtn-paper", selected && "mp-on", className)}
    >
      <Icon name={icon} size={18} aria-hidden />
    </button>
  )
}

/** Hand-lettered tab; the chosen one is a slip of paper. */
export function MewSeg({ on, small, count, zero, children, ...props }: { on: boolean; small?: boolean; count?: React.ReactNode; zero?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-pressed={on} {...props} className={cn("mp-seg", small && "mp-sm", on && "mp-on", zero && "mp-zero")}>
      {children}
      {count != null && <span className="mp-n">{count}</span>}
    </button>
  )
}

/** Luggage tag: a filter. Its hole carries the rarity wax when there is one. */
export function MewChip({ on, glyph, dot, children, ...props }: { on: boolean; glyph?: string; dot?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={on}
      {...props}
      className={cn("mp-chip", dot && "mp-rr", on && "mp-on")}
      style={dot ? ({ "--mwp-rc": dot } as React.CSSProperties) : undefined}
    >
      {glyph && <MewGlyph name={glyph} />}
      {children}
    </button>
  )
}

export const MewField = React.forwardRef<HTMLInputElement, {
  value: string
  onChange: (v: string) => void
  placeholder: string
  clearLabel: string
  shortcut?: string
}>(function MewField({ value, onChange, placeholder, clearLabel, shortcut }, ref) {
  return (
    <div className="mp-field">
      <Icon name="search" size={20} aria-hidden />
      <input ref={ref} type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoComplete="off" spellCheck={false} />
      {value ? (
        <button type="button" className="mp-x" onClick={() => onChange("")} aria-label={clearLabel}><Icon name="x" size={18} aria-hidden /></button>
      ) : shortcut ? (
        <kbd>{shortcut}</kbd>
      ) : null}
    </div>
  )
})

/** Stat stepper: − value +. */
export function MewStepper({ value, onChange, min = 0, max = 20, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string }) {
  return (
    <span className="mp-step">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label} −1`}>−</button>
      <b>{value}</b>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label} +1`}>+</button>
    </span>
  )
}

export function MewTag({ icon, tone = "neutral", children, className }: {
  icon?: IconName
  tone?: "neutral" | "good" | "warn" | "bad"
  children: React.ReactNode
  className?: string
}) {
  return (
    <span className={cn("mp-bdg", tone !== "neutral" && `mp-tone-${tone}`, className)}>
      {icon && <Icon name={icon} size={12} aria-hidden />}
      {children}
    </span>
  )
}

/** Empty, error and nothing-chosen: a sheet of paper with a stamped seal. */
export function MewState({ icon, title, lead, action, alert }: { icon?: IconName; title: string; lead?: string; action?: React.ReactNode; alert?: boolean }) {
  return (
    <div className="mp-state" role={alert ? "alert" : undefined}>
      {icon && <span className="mp-seal"><Icon name={icon} size={24} aria-hidden /></span>}
      <h3>{title}</h3>
      {lead && <p>{lead}</p>}
      {action}
    </div>
  )
}

export function MewLoading({ label }: { label: string }) {
  return (
    <div className="mp-sec" role="status" aria-live="polite">
      <span className="mp-cap">{label}</span>
      <div className="mp-grid" aria-hidden>{Array.from({ length: 24 }, (_, i) => <div key={i} className="mp-skel" />)}</div>
    </div>
  )
}
