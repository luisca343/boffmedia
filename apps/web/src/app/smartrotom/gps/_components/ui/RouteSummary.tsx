import * as React from "react"
import { cn } from "@/lib/utils"

/** A route card: label and value pairs over an optional body. Used by the guide and the empty states. */
export function GpRouteSummary({
  items,
  className,
  children,
}: {
  items: readonly { label: string; value: string }[]
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div className={cn("flex flex-col gap-3 rounded-[24px] bg-gp-paper p-5 text-gp-ink shadow-[0_12px_30px_-12px_rgb(24_55_74/0.55)]", className)}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        {items.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="text-[0.8125rem] font-semibold text-gp-ink/70">{item.label}</dt>
            <dd className="text-[1.0625rem] font-bold [overflow-wrap:anywhere]">{item.value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  )
}
