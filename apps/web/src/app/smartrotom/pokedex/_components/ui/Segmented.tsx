import Link from "next/link"
import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { PRESSED } from "./Button"

/**
 * One segmented control for every "pick one of a few" in the Pokédex.
 *
 * variant "panel"   a 36-high track with the pressed segment tinted (index filters)
 * variant "plain"   the same segments with no track, wrapping freely (appearance rows)
 * variant "overlay" translucent chips that stay legible over the 3D model or a sprite
 *
 * mode "pressed" is a group of aria-pressed buttons; "radio" is a radiogroup. An option
 * with an `href` is a link (aria-current marks the selected one) and the control becomes
 * a nav, since changing the form changes the URL.
 */
export type SegmentedVariant = "panel" | "plain" | "overlay"

export interface SegmentedOption {
  value: string
  label: ReactNode
  /** Secondary figure after the label, in mono (a count). */
  count?: ReactNode
  href?: string
  title?: string
  disabled?: boolean
  className?: string
}

const ITEM_BASE = "inline-flex shrink-0 items-center whitespace-nowrap transition-[background-color,color,box-shadow]"
const ITEM: Record<SegmentedVariant, { base: string; idle: string; on: string }> = {
  panel: {
    base: `${ITEM_BASE} h-[30px] gap-2 rounded-lg px-3 text-[0.75rem] font-normal`,
    idle: "text-[#97a6bb] hover:bg-white/[0.04] hover:text-[#f2f6fa]",
    on: `${PRESSED} text-[#f2f6fa]`,
  },
  plain: {
    base: `${ITEM_BASE} min-h-8 justify-center gap-1.5 rounded-md px-2.5 text-[0.78125rem] font-medium`,
    idle: "text-pk-surface-300 hover:bg-white/[0.05] hover:text-pk-surface-50",
    on: `${PRESSED} text-pk-surface-50`,
  },
  overlay: {
    base: `${ITEM_BASE} pointer-events-auto h-7 gap-1 rounded-[7px] border px-2.5 text-[0.6875rem] font-medium backdrop-blur-md`,
    idle: "border-white/[0.06] bg-[rgba(10,15,26,0.7)] text-pk-surface-300 hover:bg-white/[0.06] hover:text-pk-surface-50",
    on: "border-[var(--pk-accent-ui,#fb923c)] bg-[color-mix(in_oklab,var(--pk-accent-ui,#fb923c)_20%,transparent)] text-pk-surface-50",
  },
}

export function segmentClass(variant: SegmentedVariant, active: boolean, className?: string) {
  const s = ITEM[variant]
  return cn(s.base, active ? s.on : s.idle, "disabled:pointer-events-none disabled:opacity-50", className)
}

/** A lone segment-styled button (the 3D model toggle is not part of a group). */
export function SegmentButton({
  variant = "overlay",
  active = false,
  className,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: SegmentedVariant; active?: boolean }) {
  return <button {...rest} type={type} className={segmentClass(variant, active, className)} />
}

export function Segmented({
  options,
  value,
  onChange,
  label,
  labelledBy,
  mode = "pressed",
  variant = "panel",
  className,
}: {
  options: readonly SegmentedOption[]
  value: string | null
  onChange?: (value: string) => void
  /** Accessible name of the group (or `labelledBy`, the id of a visible label). */
  label?: string
  labelledBy?: string
  mode?: "pressed" | "radio"
  variant?: SegmentedVariant
  className?: string
}) {
  const hasLinks = options.some((o) => o.href)
  const track =
    variant === "panel"
      ? "gap-0.5 rounded-[11px] bg-white/[0.035] p-[3px] shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]"
      : "flex-wrap gap-1"
  const wrapper = cn("inline-flex max-w-full", track, variant === "panel" && "overflow-x-auto scrollbar-none", className)

  const items = options.map((o) => {
    const active = o.value === value
    const classes = segmentClass(variant, active, o.className)
    const body = (
      <>
        {o.label}
        {o.count !== undefined && <span className="font-pk-mono text-[0.75rem] tabular-nums opacity-75">{o.count}</span>}
      </>
    )
    if (o.href) {
      return (
        <Link key={o.value} href={o.href} prefetch aria-current={active ? "page" : undefined} title={o.title} className={classes}>
          {body}
        </Link>
      )
    }
    return (
      <button
        key={o.value}
        type="button"
        disabled={o.disabled}
        title={o.title}
        onClick={() => onChange?.(o.value)}
        {...(mode === "radio" ? { role: "radio", "aria-checked": active } : { "aria-pressed": active })}
        className={classes}
      >
        {body}
      </button>
    )
  })

  if (hasLinks) {
    return (
      <nav aria-label={label} aria-labelledby={labelledBy} className={wrapper}>
        {items}
      </nav>
    )
  }
  return (
    <div role={mode === "radio" ? "radiogroup" : "group"} aria-label={label} aria-labelledby={labelledBy} className={wrapper}>
      {items}
    </div>
  )
}
