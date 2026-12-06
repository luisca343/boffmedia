import * as React from "react"
import { cn } from "../cn"
import { Icon, type IconName } from "./icon"
import { TONE_STYLE, type Tone } from "./tone"

export type IconBoxSize = "sm" | "md" | "lg"

const SIZE: Record<IconBoxSize, string> = {
  sm: "size-control-sm",
  md: "size-control-md",
  lg: "size-control-lg",
}

export interface IconBoxProps {
  icon: IconName
  tone?: Tone
  size?: IconBoxSize
  className?: string
}

export function IconBox({ icon, tone = "accent", size = "md", className }: IconBoxProps) {
  // Neutral's token (--line-dim) is a stroke colour; its glyph reads as --muted.
  const c = tone === "neutral" ? "var(--muted)" : TONE_STYLE[tone].cssVar
  const stroke = TONE_STYLE[tone].cssVar
  return (
    <span
      style={{
        color: c,
        // Mixed against --panel rather than transparent: `.cut-frame` paints the
        // fill over the stroke slab, so a translucent one would take its tint.
        ["--cut-fill" as string]: `color-mix(in srgb, ${stroke} 12%, var(--panel))`,
        ["--cut-line" as string]: `color-mix(in srgb, ${stroke} 30%, var(--panel))`,
      }}
      className={cn(
        "inline-grid place-items-center flex-none",
        "cut-frame slant-4 [--cut-w:1px]",
        SIZE[size],
        className,
      )}
    >
      <Icon name={icon} size={size === "lg" ? 22 : size === "sm" ? 15 : 18} />
    </span>
  )
}
