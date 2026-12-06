"use client"

import { cn } from "@boffmedia/ui/cn"
import { Icon } from "@boffmedia/ui"
import { useVgcT } from "../../../i18n"

export interface NumberStepperProps {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  error?: boolean
  "aria-label"?: string
}

// One joined strip, 32px high: minus | value | plus share the frame, no gap,
// square corners. The input is the single tab stop (typing and ArrowUp/ArrowDown
// step it natively, through min/max/step); the buttons are for the pointer.
export function NumberStepper({ value, onChange, min = 0, max = 999, step = 1, error, "aria-label": ariaLabel }: NumberStepperProps) {
  const t = useVgcT("calc.a11y")
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  const set = (v: number) => onChange(clamp(Number.isNaN(v) ? min : v))
  const label = ariaLabel ?? ""
  // Without a label the keys read just "Reducir" / "Decrease" (the placeholder is trimmed).
  const down = t("stepDown", { label }).trim()
  const up = t("stepUp", { label }).trim()
  const btn =
    "grid h-full w-8 flex-none cursor-pointer place-items-center border-0 bg-transparent p-0 text-txt-dim transition-[color,background] duration-fast hover:bg-panel-2 hover:text-accent-bright focus-inset"
  return (
    <span
      className={cn(
        "inline-flex h-control-sm items-stretch border border-solid border-line-2 bg-base [[data-theme=light]_&]:bg-panel-2 focus-within:border-accent",
        error && "border-bad",
      )}
    >
      <button type="button" tabIndex={-1} aria-label={down} title={down} onClick={() => set((value || 0) - step)} className={btn}>
        <Icon name="minus" size={12} />
      </button>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        aria-label={ariaLabel}
        onChange={(e) => set(parseInt(e.target.value, 10))}
        className="w-11 min-w-0 border-0 border-x border-solid border-line-2 bg-transparent px-0.5 text-center font-mono text-12 text-txt focus-inset [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button type="button" tabIndex={-1} aria-label={up} title={up} onClick={() => set((value || 0) + step)} className={btn}>
        <Icon name="plus" size={12} />
      </button>
    </span>
  )
}
