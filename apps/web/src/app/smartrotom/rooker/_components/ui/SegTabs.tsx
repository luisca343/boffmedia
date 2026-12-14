"use client"

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * The tab strip (Todo el nido / Siguiendo, Trinos / Capturas / Combates / Fotos) and
 * the chip row that filters under it.
 *
 * `variant="tabs"` marks the active tab with a 3px accent rule on its bottom edge; the
 * strip is sticky, shares the nav's blur and scrolls sideways rather than wrapping.
 * `variant="chips"` draws the same data as 32px chips (a pill in Clásico, a 9px
 * corner in Plumaje): the active chip is inverted, ink on the canvas.
 */
export interface SegTab<T extends string> {
  key: T
  label: string
  /** A glyph before the label (the type chips draw one). */
  icon?: ReactNode
}

export interface SegTabsProps<T extends string> {
  tabs: SegTab<T>[]
  active: T
  onChange: (key: T) => void
  variant?: "tabs" | "chips"
  /** Tabs only: the display face at 18px, for the nido's two big tabs. */
  large?: boolean
  /** Accessible name of the strip. */
  label?: string
  className?: string
}

export function SegTabs<T extends string>({
  tabs,
  active,
  onChange,
  variant = "tabs",
  large = false,
  label,
  className,
}: SegTabsProps<T>) {
  if (variant === "chips") {
    return (
      <div role="tablist" aria-label={label} className={cn("rk-rail flex flex-wrap gap-1.5", className)}>
        {tabs.map((tab) => {
          const on = active === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(tab.key)}
              className={cn(
                "inline-flex h-8 flex-none items-center gap-1.5 whitespace-nowrap rounded-[0.5625rem] border px-3 text-[0.8125rem] font-semibold transition-colors",
                "[.rk-app[data-style='clasico']_&]:rounded-full",
                on
                  ? "border-rk-fg bg-rk-fg text-rk-bg"
                  : "border-rk-line-strong text-rk-fg hover:bg-rk-elevated",
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        "rk-rail sticky top-0 z-20 flex overflow-x-auto border-b border-rk-line bg-rk-nav backdrop-blur-md",
        className,
      )}
    >
      {tabs.map((tab) => {
        const on = active === tab.key
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(tab.key)}
            className={cn(
              "inline-flex min-h-[2.75rem] flex-none items-center gap-1.5 whitespace-nowrap border-y-[3px] border-y-transparent px-3 font-bold transition-colors",
              "focus-visible:-outline-offset-2 rkq-phone:min-h-12",
              large && "font-rk-display text-[1.125rem] font-extrabold",
              on
                ? "border-b-rk-accent text-rk-fg"
                : "text-rk-fg-muted hover:text-rk-fg",
            )}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
