"use client"

import { cn } from "@/lib/utils"

export interface ArSwitchProps {
  on: boolean
  onToggle: () => void
  label: string
  disabled?: boolean
}

export function Switch({ on, onToggle, label, disabled }: ArSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "flex h-8 w-14 flex-none items-center rounded-full border-2 p-[3px] disabled:cursor-not-allowed disabled:opacity-50",
        on ? "border-ar-acc bg-ar-acc" : "border-ar-line bg-[#3c2018]",
      )}
    >
      <span
        className={cn(
          "h-[22px] w-[22px] rounded-full transition-transform duration-150",
          on ? "translate-x-6 bg-ar-acc-ink" : "translate-x-0 bg-ar-dim",
        )}
      />
    </button>
  )
}
