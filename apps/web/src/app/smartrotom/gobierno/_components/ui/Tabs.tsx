"use client"

import { useId, useRef, type KeyboardEvent } from "react"
import { TONES, type Tone } from "../../_utils/tones"

/**
 * Gobierno's filter/tab family, one skin and two semantics:
 *
 * - `Tabs`: a real tablist for rows that switch visible PANELS. role=tablist/tab, roving
 *   tabindex, Arrow/Home/End move focus and selection. Pair each tab with a panel that has
 *   `id={tabIds(idBase, value).panel}` and `aria-labelledby={tabIds(idBase, value).tab}`.
 * - `Segmented`: a row of filter or view switches WITHOUT panels. Plain buttons with
 *   `aria-pressed` (default) or `aria-current` (navigation, `mode="current"`).
 *
 * `variant` picks the active skin: accent | neutral | gold | a department hue. The optional
 * count pill is paper on the active chip and paper-3 on the idle one, so it reads on both.
 * Focus is drawn by the `.gt-app :focus-visible` scope rule.
 */
export type SegVariant = "accent" | "neutral" | "gold" | "urbanismo" | "seguridad" | "hacienda" | "justicia" | "poblacion"

export type SegOption<T extends string = string> = {
  value: T
  label: string
  count?: number
  disabled?: boolean
}

type Skin = { on: string; pill: string }

const NEUTRAL: Skin = {
  on: "border-gt-ink-500/40 bg-gt-ink-500/10 text-gt-ink-800",
  pill: "text-gt-ink-800",
}

function skin(variant: SegVariant): Skin {
  if (variant === "neutral") return NEUTRAL
  const t = TONES[variant as Tone]
  // The base accent is 4.17 on its own tint over paper-3; its strong step clears 4.5 on every paper.
  const text = variant === "accent" ? "text-gt-accent-strong" : t.text
  return { on: `${t.softBorder} ${t.softBg} ${text}`, pill: text }
}

const CHIP =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-gt-sm border px-3 py-1.5 font-gt text-[0.78125rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50"
const IDLE = "border-gt-line-strong bg-gt-paper-0 text-gt-ink-600 hover:bg-gt-paper-1"

function Count({ n, active, pill }: { n: number; active: boolean; pill: string }) {
  return (
    <span
      className={`min-w-[1.125rem] rounded-[9px] px-1.5 py-px text-center font-gt-mono text-[0.6875rem] font-bold tabular-nums ${
        active ? `bg-gt-paper-0 ${pill}` : "bg-gt-paper-3 text-gt-ink-500"
      }`}
    >
      {n}
    </span>
  )
}

/** The DOM ids a tab and its panel must carry. */
export function tabIds(idBase: string, value: string) {
  return { tab: `${idBase}-tab-${value}`, panel: `${idBase}-panel-${value}` }
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
  variant = "accent",
  idBase,
  "aria-label": ariaLabel,
  className = "",
}: {
  value: T
  onChange: (v: T) => void
  options: SegOption<T>[]
  variant?: SegVariant
  /** Prefix for tab/panel ids (see `tabIds`). Defaults to a generated id. */
  idBase?: string
  "aria-label"?: string
  className?: string
}) {
  const auto = useId()
  const base = idBase ?? auto
  const s = skin(variant)
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const enabled = options.filter((o) => !o.disabled)
    if (enabled.length === 0) return
    const cur = enabled.findIndex((o) => o.value === options[i].value)
    let next = -1
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (cur + 1) % enabled.length
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (cur - 1 + enabled.length) % enabled.length
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = enabled.length - 1
    if (next < 0) return
    e.preventDefault()
    const target = enabled[next]
    onChange(target.value)
    refs.current[target.value]?.focus()
  }

  return (
    <div role="tablist" aria-label={ariaLabel} className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {options.map((o, i) => {
        const active = o.value === value
        const ids = tabIds(base, o.value)
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[o.value] = el
            }}
            id={ids.tab}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={ids.panel}
            tabIndex={active ? 0 : -1}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={`${CHIP} ${active ? s.on : IDLE}`}
          >
            {o.label}
            {o.count !== undefined && <Count n={o.count} active={active} pill={s.pill} />}
          </button>
        )
      })}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  variant = "accent",
  mode = "pressed",
  "aria-label": ariaLabel,
  className = "",
}: {
  value: T
  onChange: (v: T) => void
  options: SegOption<T>[]
  variant?: SegVariant
  /** `pressed` (filters, default): aria-pressed. `current` (navigation between views): aria-current. */
  mode?: "pressed" | "current"
  "aria-label"?: string
  className?: string
}) {
  const s = skin(variant)
  return (
    <div role="group" aria-label={ariaLabel} className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            disabled={o.disabled}
            aria-pressed={mode === "pressed" ? active : undefined}
            aria-current={mode === "current" && active ? "true" : undefined}
            onClick={() => onChange(o.value)}
            className={`${CHIP} ${active ? s.on : IDLE}`}
          >
            {o.label}
            {o.count !== undefined && <Count n={o.count} active={active} pill={s.pill} />}
          </button>
        )
      })}
    </div>
  )
}
