import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * The 11px uppercase capsule that labels everything in Rooker — SHINY, VIVO, PRÓX,
 * CAPTURA. One shape, one type scale. `variant` is the meaning: a tinted fill with the
 * matching `-ink` text, so the label clears 4.5:1 on every canvas. `className` is for
 * layout only.
 */
export type PillVariant = "accent" | "ok" | "warn" | "bad" | "info" | "neutral"

const VARIANT: Record<PillVariant, string> = {
  accent: "border border-rk-accent/30 bg-rk-accent/15 text-rk-accent-ink",
  ok: "border border-rk-ok/30 bg-rk-ok/15 text-rk-ok-ink",
  warn: "border border-rk-warn/30 bg-rk-warn/15 text-rk-warn-ink",
  bad: "border border-rk-bad/30 bg-rk-bad/15 text-rk-bad-ink",
  info: "border border-rk-info/30 bg-rk-info/15 text-rk-info-ink",
  neutral: "border border-rk-line-strong bg-rk-elevated text-rk-fg-muted",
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
        "inline-flex items-center gap-1 rounded-rk-pill px-[0.4375rem] py-[2px]",
        "text-[0.6875rem] font-extrabold uppercase leading-[1.5] tracking-[.04em]",
        VARIANT[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}
