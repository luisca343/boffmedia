"use client"
import * as React from "react"
import { cn } from "@/lib/utils"
import { SR_FOCUS_CUT } from "./focus"

export type SrSegmentedSize = "sm" | "md" | "lg"

/** Same heights as the Button (32/40/48), cut at height/4. */
const SIZES: Record<SrSegmentedSize, string> = {
  sm: "h-8 [--cut:8px] px-3 text-xs",
  md: "h-10 [--cut:10px] px-4 text-[0.8125rem]",
  lg: "h-12 [--cut:12px] px-5 text-[0.9375rem]",
}

export interface SrSegmentedOption<T extends string> {
  value: T
  label: React.ReactNode
  /** Optional leading visual (swatches, flag, icon). */
  lead?: React.ReactNode
}

/**
 * A pick-one control: a row of slanted chips, outlined when off. The chosen chip is the
 * one orange thing in the row (dark ink on orange). Buttons with aria-pressed rather
 * than radios, because every pick applies immediately.
 */
export function SrSegmented<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled,
  size = "md",
  className,
}: {
  value: T | null
  options: SrSegmentedOption<T>[]
  onChange: (value: T) => void
  /** Accessible name for the group. */
  label: string
  disabled?: boolean
  /** Same steps as SmartRotomButton. */
  size?: SrSegmentedSize
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex items-stretch gap-2", className)}>
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              "cut cut-edge-slant inline-flex flex-1 items-center justify-center gap-2 border",
              SIZES[size],
              "font-display font-bold uppercase leading-none tracking-[0.07em]",
              "transition-colors duration-150",
              SR_FOCUS_CUT,
              // Disabled: .5, no hover (hover rules are `enabled:`), cursor-wait while pending.
              "disabled:opacity-50 disabled:cursor-wait",
              active
                ? "border-sr-accent bg-sr-accent text-sr-accent-ink [--cut-line:var(--sr-accent)]"
                : "border-sr-line-2 bg-transparent text-sr-txt-muted [--cut-line:var(--sr-line-2)] enabled:hover:border-sr-txt-dim enabled:hover:text-sr-txt enabled:hover:[--cut-line:var(--sr-txt-dim)]",
            )}
          >
            {opt.lead}
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
