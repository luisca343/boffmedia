import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Empty, loading and offline copy. `notice` announces itself politely; the rest stay quiet so
 * a list refresh does not chatter.
 */
export function GjEmptyState({
  title,
  body,
  action,
  notice = false,
  className,
}: {
  title: string
  body?: string
  action?: React.ReactNode
  notice?: boolean
  className?: string
}) {
  return (
    <div
      role={notice ? "status" : undefined}
      className={cn("flex flex-col items-start gap-2 rounded-[16px] border-2 border-dashed border-gj-ink bg-gj-paper p-4 text-gj-ink", className)}
    >
      <p className="font-gj-display text-[1.125rem] leading-tight">{title}</p>
      {body ? <p className="text-[0.9375rem] leading-relaxed">{body}</p> : null}
      {action}
    </div>
  )
}
