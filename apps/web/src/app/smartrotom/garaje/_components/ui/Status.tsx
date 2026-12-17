import * as React from "react"
import { cn } from "@/lib/utils"
import type { VehicleStatus } from "../../_types/vehicle"

/**
 * A state chip. The colour is never the only signal: each tone has its own glyph and the label
 * is always text, so the chip reads the same in greyscale and to a screen reader.
 */
export type GjStatusTone = VehicleStatus | "neutral"

const TONE: Record<GjStatusTone, { color: string; glyph: string }> = {
  live: { color: "text-gj-available", glyph: "rounded-full bg-current" },
  driving: { color: "text-gj-ink", glyph: "rounded-[2px] bg-gj-yellow ring-2 ring-gj-ink" },
  lastSeen: { color: "text-gj-last", glyph: "rounded-full border-2 border-current bg-transparent" },
  neutral: { color: "text-gj-ink", glyph: "rounded-[2px] bg-current" },
}

export function GjStatus({ tone, children, className }: { tone: GjStatusTone; children: React.ReactNode; className?: string }) {
  const style = TONE[tone]
  return (
    <span className={cn("inline-flex items-center gap-2 font-gj text-[0.8125rem] font-semibold leading-none", style.color, className)}>
      <i aria-hidden className={cn("inline-block h-2.5 w-2.5", style.glyph)} />
      {children}
    </span>
  )
}
