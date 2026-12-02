"use client"
import * as React from "react"
import { cn } from "@/lib/utils"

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
  className,
}: {
  value: T | null
  options: SrSegmentedOption<T>[]
  onChange: (value: T) => void
  /** Accessible name for the group. */
  label: string
  disabled?: boolean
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
              "cut cut-edge-slant [--cut:8px] inline-flex h-10 flex-1 items-center justify-center gap-2 border px-4",
              "font-display text-[0.8125rem] font-bold uppercase leading-none tracking-[0.07em]",
              "transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-accent",
              "disabled:cursor-wait",
              active
                ? "border-sr-accent bg-sr-accent text-sr-accent-ink [--cut-line:var(--sr-accent)]"
                : "border-sr-line-2 bg-transparent text-sr-txt-muted [--cut-line:var(--sr-line-2)] hover:border-sr-txt-dim hover:text-sr-txt hover:[--cut-line:var(--sr-txt-dim)]",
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
