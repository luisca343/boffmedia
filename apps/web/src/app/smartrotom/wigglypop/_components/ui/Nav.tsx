"use client"

import { useRef, type KeyboardEvent, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Icon, type IconName } from "./Icon"

/**
 * The pill tab row (format tabs, order filters, seller-dashboard status tabs).
 * The active tab is the pink gradient — the SAME gradient as the primary button
 * (`wp-grad-primary`), which is what makes the chrome read as one object.
 *
 * The pill never outgrows its container: it scrolls inside itself (`overflow-x-auto`) and
 * the tabs keep their size (`shrink-0`). Arrow keys / Home / End move focus and selection
 * (roving tabindex: only the selected tab is a tab stop).
 */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: ReadonlyArray<{ key: T; label: string; icon?: IconName; count?: number }>
  value: T
  onChange: (next: T) => void
  className?: string
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let next = -1
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % tabs.length
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + tabs.length) % tabs.length
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = tabs.length - 1
    if (next < 0) return
    e.preventDefault()
    onChange(tabs[next].key)
    refs.current[tabs[next].key]?.focus()
  }
  return (
    <div
      role="tablist"
      className={cn(
        "wp-noscroll flex max-w-full gap-1 overflow-x-auto rounded-wp-pill border-wp border-wp-line/24 bg-white p-[0.3125rem] shadow-wp-soft",
        className,
      )}
    >
      {tabs.map((t, i) => {
        const active = t.key === value
        return (
          <button
            key={t.key}
            ref={(el) => {
              refs.current[t.key] = el
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.key)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "inline-flex shrink-0 items-center gap-[0.4375rem] whitespace-nowrap rounded-wp-pill px-4 py-2 font-wp text-[0.8125rem] font-extrabold",
              "transition-[color,background-color,box-shadow,filter] duration-150 ease-wp-soft",
              active
                ? "wp-grad-primary text-wp-on-accent shadow-wp-tab"
                : "text-wp-fg-muted hover:text-wp-accent-ink",
            )}
          >
            {t.icon && <Icon name={t.icon} size={15} />}
            {t.label}
            {t.count !== undefined && <span className="opacity-55">{t.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** The compact segmented control (grid/list density, Pokémon/Objeto/Lote). */
export function Seg<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: ReadonlyArray<{ key: T; label?: string; icon?: IconName; title?: string }>
  value: T
  onChange: (next: T) => void
  className?: string
}) {
  return (
    <div
      className={cn(
        "inline-flex gap-[3px] rounded-wp-pill border-wp border-wp-line/24 bg-white p-[3px]",
        className,
      )}
    >
      {options.map((o) => {
        const active = o.key === value
        return (
          <button
            key={o.key}
            onClick={() => onChange(o.key)}
            title={o.title}
            aria-label={o.title ?? o.label}
            aria-pressed={active}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-wp-pill px-[0.8125rem] py-2 font-wp text-[0.8125rem] font-extrabold transition-colors",
              active ? "bg-wp-accent text-wp-on-accent" : "text-wp-fg-muted hover:text-wp-accent-ink",
            )}
          >
            {o.icon && <Icon name={o.icon} size={14} />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * The numbered stepper — the sell wizard and the escrow tracker share it.
 *
 * Three states, and the colour split is the point: the CURRENT step is accent pink
 * (this is where you are), a DONE step is green (this is settled). Escrow leans on
 * that hard — a green "Pago liberado" means the money genuinely moved.
 */
export function Stepper({
  steps,
  current,
  className,
}: {
  steps: readonly string[]
  /** Index of the active step. Pass -1 for an off-ramp (refunded), which greys all. */
  current: number
  className?: string
}) {
  return (
    <ol className={cn("flex flex-wrap items-center gap-y-2", className)}>
      {steps.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={label} className="flex min-w-0 items-center">
            {i > 0 && (
              <span
                className={cn(
                  "mx-2.5 h-[2.5px] w-[2.875rem] rounded-wp-pill max-sm:mx-1.5 max-sm:w-4",
                  done || active ? "bg-wp-green" : "bg-wp-line/24",
                )}
              />
            )}
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={cn(
                  "flex h-[1.875rem] w-[1.875rem] flex-none items-center justify-center rounded-wp-pill border-2 font-wp text-[0.8125rem] font-extrabold",
                  done
                    ? "border-wp-green bg-wp-green text-wp-on-accent"
                    : active
                      ? "border-wp-accent bg-wp-accent text-wp-on-accent"
                      : "border-wp-line/46 bg-white text-wp-fg-subtle",
                )}
              >
                {done ? <Icon name="check" size={14} stroke={3} /> : i + 1}
              </span>
              <span
                className={cn(
                  "min-w-0 font-wp text-[0.8125rem] font-semibold",
                  done || active ? "text-wp-fg" : "text-wp-fg-subtle",
                )}
              >
                {label}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** The count bubble on a nav tab. */
export function NavBadge({
  children,
  variant = "info",
  className,
}: {
  children: ReactNode
  variant?: "info" | "warn" | "bad" | "accent"
  className?: string
}) {
  const VARIANT = {
    info: "bg-wp-teal",
    warn: "bg-wp-gold",
    bad: "bg-wp-rose",
    accent: "bg-wp-accent",
  } as const
  return (
    <span
      className={cn(
        "absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-wp-pill border-2 border-white px-1",
        "wp-num font-wp text-[0.6875rem] font-extrabold leading-none text-wp-on-accent",
        VARIANT[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}
