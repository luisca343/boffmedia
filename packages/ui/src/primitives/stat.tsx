import * as React from "react"
import { cn } from "../cn"
import { CAPTION } from "./caption"
import { TONE_STYLE, type Tone } from "./tone"

export interface StatItem {
  n: React.ReactNode
  l: string
  tone?: Tone
  delta?: React.ReactNode
}

export type StatsSize = "lg" | "md" | "sm"

const NUM: Record<StatsSize, string> = { lg: "text-54", md: "text-32", sm: "text-20" }
const GAP: Record<StatsSize, string> = { lg: "gap-[1.375rem]", md: "gap-[1.125rem]", sm: "gap-[0.875rem]" }

/** The scoreboard: a bare row of numbers split by skewed 2px dividers. */
export function Stats({ items, size = "md", className }: { items: StatItem[]; size?: StatsSize; className?: string }) {
  const inline = size === "sm"
  return (
    <div className={cn("flex w-max items-stretch", GAP[size], className)}>
      {items.map((s, i) => {
        const tone = s.tone ? TONE_STYLE[s.tone] : null
        return (
          <React.Fragment key={i}>
            {i > 0 && (
              <span
                aria-hidden="true"
                className={cn("w-0.5 bg-line-2 -skew-x-12", inline ? "h-[1.125rem] self-center" : "self-stretch")}
              />
            )}
            <div className={cn("flex", inline ? "items-baseline gap-[0.4375rem]" : "flex-col gap-2")}>
              <span
                className={cn(
                  "block font-display font-extrabold italic leading-none tabular-nums [&_b]:text-accent [&_em]:text-accent",
                  NUM[size],
                  tone ? tone.fg : "text-txt",
                )}
              >
                {s.n}
              </span>
              <span className={cn("block text-txt-muted", CAPTION)}>{s.l}</span>
              {s.delta != null && (
                <span
                  className={cn(
                    "block font-mono text-11 font-semibold tracking-display",
                    tone ? tone.fg : "text-txt-muted",
                  )}
                >
                  {s.delta}
                </span>
              )}
            </div>
          </React.Fragment>
        )
      })}
    </div>
  )
}
