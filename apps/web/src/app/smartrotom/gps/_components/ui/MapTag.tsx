import * as React from "react"
import { cn } from "@/lib/utils"

/** A legend or label chip. The tone sets its glyph as well as its colour, so it survives greyscale. */
export function GpMapTag({ tone, children, className }: { tone: "road" | "origin" | "destination" | "cut"; children: React.ReactNode; className?: string }) {
  const glyph = {
    road: "h-[3px] w-4 bg-gp-ink",
    origin: "h-3 w-3 rounded-full bg-gp-water border-2 border-gp-ink",
    destination: "h-3 w-3 rotate-45 bg-gp-route",
    cut: "h-3 w-3 border-2 border-dotted border-[#D63A37] bg-transparent",
  }[tone]
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full bg-gp-paper px-3 py-1 text-[0.8125rem] font-semibold text-gp-ink shadow-[0_2px_8px_-4px_rgb(24_55_74/0.6)]", className)}>
      <i aria-hidden className={cn("inline-block", glyph)} />
      {children}
    </span>
  )
}
