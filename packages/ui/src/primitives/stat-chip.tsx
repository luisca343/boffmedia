import * as React from "react"
import { cn } from "../cn"
import { CAPTION } from "./caption"
import { Icon, type IconName } from "./icon"
import { TONE_STYLE, type Tone } from "./tone"

export type StatChipSize = "sm" | "md" | "lg"

export interface StatChipProps {
  /** Optional leading glyph. Rendered at `sm` only: the larger tiles let the
   *  number carry the emphasis. */
  icon?: IconName
  value: React.ReactNode
  label: React.ReactNode
  tone?: Tone
  /** `sm` (default) is the inline 32px box for a header meta row; `md` and `lg`
   *  are tiles for headline numbers. */
  size?: StatChipSize
  delta?: React.ReactNode
  /** A descriptive second line ("of 582 cards"): muted, never tone-coloured.
   *  `delta` stays the toned change figure. */
  hint?: React.ReactNode
  className?: string
}

const BOX: Record<StatChipSize, string> = {
  sm: "inline-flex items-center gap-2 h-control-sm px-3 border-t-2",
  md: "flex flex-col gap-2 px-3 py-2.5 border-t-[3px]",
  lg: "flex flex-col gap-2 px-4 py-3.5 border-t-[3px]",
}
const NUM: Record<StatChipSize, string> = { sm: "text-16", md: "text-28", lg: "text-44" }

/** The top-rule tile: square, 1px frame, a coloured rule on top. Square on
 *  purpose; the rule is the tone. */
export function StatChip({ icon, value, label, tone = "neutral", size = "sm", delta, hint, className }: StatChipProps) {
  const style = TONE_STYLE[tone]
  return (
    <div className={cn("bg-base border border-line", BOX[size], style.rule, className)}>
      {icon && size === "sm" && <Icon name={icon} size={14} className={style.fg} />}
      <b
        className={cn(
          "font-display font-extrabold italic leading-none tabular-nums",
          NUM[size],
          tone === "neutral" ? "text-txt" : style.fg,
        )}
      >
        {value}
      </b>
      <span className={cn("text-txt-muted", CAPTION)}>{label}</span>
      {delta != null && (
        <span className={cn("font-mono text-11 font-semibold tracking-display", tone === "neutral" ? "text-txt-muted" : style.fg)}>
          {delta}
        </span>
      )}
      {hint != null && <span className="font-mono text-11 text-txt-muted">{hint}</span>}
    </div>
  )
}
