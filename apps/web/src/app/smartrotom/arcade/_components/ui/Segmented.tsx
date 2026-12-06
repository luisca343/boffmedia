"use client"

import { cn } from "@/lib/utils"

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Data-hue active skin (rarity colours). Replaces the default cyan active classes. */
  activeClassName?: string
}

export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  disabled?: boolean
  /** Track heights 32 / 40. */
  size?: "sm" | "md"
}

export function Segmented<T extends string>({ options, value, onChange, label, disabled, size = "md" }: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cn(
        "inline-flex max-w-full flex-wrap gap-0.5 rounded-lg border border-white/[.08] bg-black/40 p-0.5",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              size === "sm" ? "h-[1.625rem]" : "h-[2.125rem]",
              "ar-lift rounded-md border px-3 font-ar text-[0.6875rem] font-semibold uppercase tracking-[0.08em]",
              active
                ? (o.activeClassName ?? "border-ar-cyan/40 bg-ar-cyan/[.18] text-ar-cyan")
                : "border-transparent text-ar-ink-dim hover:text-ar-ink",
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
