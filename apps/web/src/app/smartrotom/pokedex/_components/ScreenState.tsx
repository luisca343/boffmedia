"use client"
import type { ReactNode } from "react"
import { RefreshCwIcon } from "@boffmedia/ui"

// One grammar for a screen that has nothing to show yet: loading (skeleton rows, never a
// spinner over an empty page), empty (what happened + what to do), error (what failed + retry).
// A failed load is never rendered as an empty list.

export function SkeletonRows({ rows = 8, label }: { rows?: number; label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col divide-y divide-white/[0.04] border-y border-white/[0.06]">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 py-3.5">
          <span className="h-3.5 w-40 animate-pulse rounded bg-white/[0.06] motion-reduce:animate-none" />
          <span className="h-3 flex-1 animate-pulse rounded bg-white/[0.035] motion-reduce:animate-none" />
          <span className="h-3 w-8 animate-pulse rounded bg-white/[0.05] motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  )
}

export function ScreenMessage({
  title,
  hint,
  action,
  tone = "empty",
}: {
  title: string
  hint?: string
  action?: ReactNode
  tone?: "empty" | "error"
}) {
  return (
    <div role={tone === "error" ? "alert" : undefined} className="flex flex-col items-start gap-1 border-y border-white/[0.06] py-6">
      <p className="m-0 text-[0.9375rem] font-medium text-pk-surface-100">{title}</p>
      {hint && <p className="m-0 text-[0.8125rem] text-pk-surface-400">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export const stateButton =
  "inline-flex items-center gap-1.5 rounded-lg bg-white/[0.03] px-3 py-2 text-[0.8125rem] font-medium text-pk-surface-200 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] transition-colors hover:text-pk-surface-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pk-primary-300"

export function RetryButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className={stateButton}>
      <RefreshCwIcon className="h-4 w-4" />
      {label}
    </button>
  )
}
