import * as React from "react"
import { cn } from "../cn"
import { CAPTION } from "./caption"
import { TONE_STYLE, type Tone } from "./tone"

export type BadgeSize = "md" | "lg"

const SIZE: Record<BadgeSize, string> = {
  md: "h-[1.375rem] px-3 gap-[0.4375rem]",
  lg: "h-7 px-[0.875rem] gap-2 text-11 tracking-caps",
}

export interface BadgeProps {
  size?: BadgeSize
  tone?: Tone
  /** Solid accent with a pulsing dot: something is happening right now. */
  live?: boolean
  /** Draws the 6px dot on any tone. */
  dot?: boolean
  /** A dot that pulses on any tone (implies `dot`), without the solid `live` fill:
   *  a check or a connection in progress. Stays still under reduced motion. */
  pulse?: boolean
  children: React.ReactNode
  className?: string
}

/** The status pill (Status board, option A "Tinte"). No stroke: the tint is the
 *  whole drawing. Never wraps. */
export function Badge({ tone = "neutral", size = "md", live, dot, pulse, children, className }: BadgeProps) {
  const style = TONE_STYLE[tone]
  const showDot = live || dot || pulse
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap cut slant-4",
        CAPTION,
        SIZE[size] ?? SIZE.md,
        live ? "bg-accent text-accent-ink" : [style.tint, style.ink],
        className,
      )}
    >
      {showDot && (
        <i
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full bg-current",
            (live || pulse) && "animate-[bm-pulse_2s_ease-in-out_infinite] motion-reduce:animate-none",
          )}
        />
      )}
      {children}
    </span>
  )
}
