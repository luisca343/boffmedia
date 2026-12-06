import * as React from "react"
import { cn } from "../cn"
import { Select, type SelectOption } from "../primitives"

export interface DkSelectOption {
  value: string | number
  label: string
}

export interface DkSelectProps {
  value: string | number
  options: (DkSelectOption | string)[]
  onChange: (value: string) => void
  minWidth?: string
  /** Visible label drawn inside the field (32px). Replaces `aria-label`. */
  label?: string
  "aria-label"?: string
  className?: string
}

export function DkSelect({ value, options, onChange, minWidth, label, "aria-label": ariaLabel, className }: DkSelectProps) {
  const selectOptions: SelectOption[] = options.map((o) => {
    const v = typeof o === "object" ? o.value : o
    const l = typeof o === "object" ? o.label : o
    return { value: String(v), label: String(l) }
  })

  if (label) {
    // The width limit belongs to the whole frame, not to the native select. It is wider than the
    // unlabelled cap so the value area keeps about the same room once the label cell is in, and
    // it never exceeds the row on a phone.
    return (
      <div style={{ minWidth }} className={cn("max-w-full sm:max-w-[25rem]", className)}>
        <Select
          label={label}
          labelPosition="inside"
          value={String(value)}
          options={selectOptions}
          onChange={onChange}
          aria-label={ariaLabel}
          size="sm"
        />
      </div>
    )
  }

  return (
    <div style={{ minWidth }}>
      <Select
        value={String(value)}
        options={selectOptions}
        onChange={onChange}
        aria-label={ariaLabel}
        size="sm"
        className={cn("max-w-[17.5rem]", className)}
      />
    </div>
  )
}
