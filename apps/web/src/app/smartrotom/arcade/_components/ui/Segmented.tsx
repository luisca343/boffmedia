"use client"

import { cn } from "@/lib/utils"

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Data-hue active skin (rarity colours). Replaces the default amber active classes. */
  activeClassName?: string
}

export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  disabled?: boolean
  /** Item heights 32 / 40 (44 under 700px, where it spans the row). */
  size?: "sm" | "md"
}

export function Segmented<T extends string>({ options, value, onChange, label, disabled, size = "md" }: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cn(
        "inline-flex max-w-full gap-1 rounded-lg border-2 border-ar-line bg-ar-bg-2 p-1 arq-699:flex arq-699:w-full",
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
              size === "sm" ? "min-h-8" : "min-h-10",
              "inline-flex items-center justify-center gap-2 rounded-md px-3.5 font-ar text-[15px] font-bold arq-699:min-h-11 arq-699:flex-1 arq-699:px-1.5",
              active
                ? (o.activeClassName ?? "bg-ar-acc text-ar-acc-ink shadow-[0_0_calc(16px*var(--ar-glow))_rgb(255_194_74/.6)]")
                : "bg-transparent text-ar-ink hover:bg-ar-hover",
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
