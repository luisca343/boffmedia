import * as React from "react"
import { cn } from "@/lib/utils"

export type Stage = { id: string; title: string; detail?: string }

/**
 * The confirmed stages of something that takes time: a tow, a road work. They are states the server reports, never a
 * percentage. `current` is the position of the one under way; a value past the end means everything is done.
 */
export function Stages({ stages, current, label, vertical = false, className }: { stages: readonly Stage[]; current: number; label: string; vertical?: boolean; className?: string }) {
  return (
    <ol aria-label={label} className={cn("vl-stages", className)} data-vertical={vertical || undefined}>
      {stages.map((stage, i) => (
        <li key={stage.id} data-state={i < current ? "done" : i === current ? "now" : "next"} aria-current={i === current ? "step" : undefined}>
          <i aria-hidden>
            <svg viewBox="0 0 16 16">
              <path d="M3.5 8.5l3 3 6-7" />
            </svg>
          </i>
          <span>
            <b>{stage.title}</b>
            {stage.detail ? <small>{stage.detail}</small> : null}
          </span>
        </li>
      ))}
    </ol>
  )
}
