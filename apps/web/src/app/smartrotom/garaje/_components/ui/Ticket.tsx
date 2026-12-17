import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * The paper ticket of design 81: light stock with a dashed rule and two notches where the rule
 * meets the edges. It sits on the navy sheet, so the notches take the sheet colour. Used for the
 * vehicle's location and for historical records (Hippo's ticket).
 */
export function GjTicket({
  head,
  children,
  className,
  labelledBy,
}: {
  head?: React.ReactNode
  children: React.ReactNode
  className?: string
  labelledBy?: string
}) {
  return (
    <section aria-labelledby={labelledBy} className={cn("relative flex flex-col gap-3 rounded-[16px] bg-gj-paper px-5 py-4 text-gj-ink", className)}>
      {head}
      <div aria-hidden className="relative -mx-5 my-1 border-t-2 border-dashed border-gj-ink/55">
        <span className="absolute -left-[11px] -top-[11px] h-[22px] w-[22px] rounded-full bg-gj-ink" />
        <span className="absolute -right-[11px] -top-[11px] h-[22px] w-[22px] rounded-full bg-gj-ink" />
      </div>
      {children}
    </section>
  )
}
