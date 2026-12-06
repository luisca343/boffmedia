import * as React from "react"
import { cn } from "../cn"
import { CAPTION } from "./caption"
import { CHIP_FOCUS, CHIP_INTERACTIVE, chipClasses, type ChipSize } from "./chip"
import { LeadBar } from "./marks"

export interface FilterChip {
  value: string
  label: React.ReactNode
  count?: number
  color?: string
}

export interface ChipGroupProps {
  label?: React.ReactNode
  value: string | string[]
  onChange?: (value: string | string[]) => void
  options: FilterChip[]
  multi?: boolean
  size?: ChipSize
  className?: string
}

export function ChipGroup({ label, value, onChange, options, multi = false, size = "sm", className }: ChipGroupProps) {
  const vals = multi ? (Array.isArray(value) ? value : []) : value
  const isOn = (v: string) => (multi ? (vals as string[]).indexOf(v) >= 0 : vals === v)
  const toggle = (v: string) => {
    if (!onChange) return
    if (multi) onChange(isOn(v) ? (vals as string[]).filter((x) => x !== v) : (vals as string[]).concat([v]))
    else onChange(v)
  }
  return (
    <div className={cn("flex flex-col gap-[0.3125rem]", className)}>
      {label && <span className={cn(CAPTION, "text-txt-dim")}>{label}</span>}
      <div role="group" aria-label={typeof label === "string" ? label : undefined} className="flex flex-wrap gap-1">
        {options.map((o) => {
          const on = isOn(o.value)
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(o.value)}
              style={o.color ? ({ ["--fc" as string]: o.color } as React.CSSProperties) : undefined}
              className={cn(chipClasses(on, size), "[--fc:var(--line-2)]", !on && CHIP_INTERACTIVE, CHIP_FOCUS)}
            >
              {on && <LeadBar />}
              {o.color && <span className="w-2 h-2 rounded-full bg-[var(--fc)]" />}
              {o.label}
              {o.count != null && (
                <span className={cn("font-mono text-10 font-semibold leading-none", on ? "text-txt-muted" : "text-txt-dim")}>
                  {o.count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
