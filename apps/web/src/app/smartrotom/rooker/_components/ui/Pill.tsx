import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * The small tag that labels things in Rooker — SHINY, VIVO, PRÓX, CAPTURA. One shape,
 * one type scale (12px bold, 22px tall, a 6px corner that does not follow the style).
 * `variant` is the meaning: a tinted fill with the matching `-ink` text, so the label
 * clears 4.5:1 on every canvas. `className` is for layout only.
 */
export type PillVariant = "accent" | "ok" | "warn" | "bad" | "info" | "neutral"

const VARIANT: Record<PillVariant, string> = {
  accent: "bg-rk-accent/15 text-rk-accent-ink",
  ok: "bg-rk-ok/15 text-rk-ok-ink",
  warn: "bg-rk-warn/15 text-rk-warn-ink",
  bad: "bg-rk-bad/15 text-rk-bad-ink",
  info: "bg-rk-info/15 text-rk-info-ink",
  neutral: "bg-rk-elevated text-rk-fg",
}

export interface PillProps {
  children: ReactNode
  variant?: PillVariant
  className?: string
  title?: string
}

export function Pill({ children, variant = "neutral", className, title }: PillProps) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-[1.375rem] items-center gap-1 rounded-[0.375rem] px-2",
        "text-[0.75rem] font-bold leading-none",
        VARIANT[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}
