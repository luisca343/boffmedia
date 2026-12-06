import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { CAPTION_11 } from "./caption"
import { Icon } from "./icon"
import { LeadBar } from "./marks"
import { TONE_STYLE, type Tone } from "./tone"

export type ChipSize = "sm" | "md"

// `.cut-tag` + its `-edge` stroke at the 8px rung. `relative` hosts the LeadBar.
const BASE = cn(
  "relative inline-flex items-center gap-2 whitespace-nowrap border border-solid px-3",
  CAPTION_11,
  "cut-tag cut-tag-edge chamfer-8",
  "transition-[color,border-color,background] duration-fast ease-std",
)

const SIZE: Record<ChipSize, string> = {
  sm: "h-control-sm",
  md: "h-control-md",
}

// Selection grammar (dd18): the selected chip trades its frame for the dim line,
// lifts its fill to panel-2 and grows a leading bar plus 4px of padding.
const SELECTED = "border-line-dim [--cut-line:var(--line-dim)] bg-panel-2 text-txt pl-[0.875rem]"
const UNSELECTED = "border-line-2 [--cut-line:var(--line-2)] bg-panel text-txt-muted"

/** Chip chassis classes, shared with `ChipGroup` so both draw the same chip. */
export function chipClasses(selected: boolean | undefined, size: ChipSize = "sm"): string {
  return cn(BASE, SIZE[size], selected ? SELECTED : UNSELECTED)
}

// The `.cut-tag` clip takes a CSS outline away with the corner, so keyboard
// focus is drawn the way Input draws it: the border and the chamfer stroke
// both switch to the accent.
export const CHIP_FOCUS = "focus-edge focus-visible:text-txt"

export const CHIP_INTERACTIVE = "hover:text-txt hover:border-line-2 hover:bg-panel-2 cursor-pointer"

// Selected chip in a status tone: the border and the chamfer stroke take the tone
// line, written out per tone so Tailwind's JIT sees every class. `accent` keeps
// the plain selected look (the dim line and the orange bar), so it has no entry.
const TONE_LINE: Partial<Record<Tone, string>> = {
  ok: "border-[color-mix(in_srgb,var(--ok)_50%,transparent)] [--cut-line:color-mix(in_srgb,var(--ok)_50%,transparent)]",
  warn: "border-[color-mix(in_srgb,var(--warn)_50%,transparent)] [--cut-line:color-mix(in_srgb,var(--warn)_50%,transparent)]",
  bad: "border-[color-mix(in_srgb,var(--bad)_50%,transparent)] [--cut-line:color-mix(in_srgb,var(--bad)_50%,transparent)]",
  info: "border-[color-mix(in_srgb,var(--info)_50%,transparent)] [--cut-line:color-mix(in_srgb,var(--info)_50%,transparent)]",
}

/** Classes a selected chip adds for a status tone (none for accent or unselected). */
export function chipToneClasses(selected: boolean | undefined, tone: Tone = "accent"): string | undefined {
  const line = selected ? TONE_LINE[tone] : undefined
  return line ? cn(TONE_STYLE[tone].fg, line) : undefined
}

export interface ChipProps {
  children: React.ReactNode
  selected?: boolean
  /** Status tone of the selected state: the leading bar, the label and the frame.
   *  Defaults to accent, which is the plain selected chip. */
  tone?: Tone
  size?: ChipSize
  onRemove?: () => void
  onClick?: () => void
  href?: string
  className?: string
}

export function Chip({ children, selected, tone = "accent", size = "sm", onRemove, onClick, href, className }: ChipProps) {
  const t = useT()
  const chassis = cn(chipClasses(selected, size), chipToneClasses(selected, tone))

  if (onRemove) {
    return (
      <span className={cn(chassis, "pr-1 has-[:focus-visible]:border-accent has-[:focus-visible]:[--cut-line:var(--accent)]", className)}>
        {selected && <LeadBar tone={tone} />}
        {children}
        <button
          type="button"
          aria-label={typeof children === "string" ? t("removeItem", { label: children }) : t("removeFilter")}
          onClick={onRemove}
          className="grid place-items-center size-6 p-0 border-0 bg-transparent text-txt-dim cursor-pointer transition-[color] duration-fast ease-std hover:text-txt outline-none focus-ring focus-visible:text-accent-bright"
        >
          <Icon name="x" size={14} />
        </button>
      </span>
    )
  }

  if (href) {
    return (
      <a href={href} onClick={onClick} className={cn(chassis, !selected && CHIP_INTERACTIVE, CHIP_FOCUS, className)}>
        {selected && <LeadBar tone={tone} />}
        {children}
      </a>
    )
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={!!selected}
        className={cn(chassis, !selected && CHIP_INTERACTIVE, CHIP_FOCUS, className)}
      >
        {selected && <LeadBar tone={tone} />}
        {children}
      </button>
    )
  }
  return (
    <span className={cn(chassis, className)}>
      {selected && <LeadBar tone={tone} />}
      {children}
    </span>
  )
}
