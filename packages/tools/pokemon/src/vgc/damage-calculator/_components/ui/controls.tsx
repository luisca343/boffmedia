"use client"

import * as React from "react"
import { cn } from "@boffmedia/ui/cn"
import { Input as KitInput, Select as KitSelect, type SelectOption, type InputProps as KitInputProps, type InputSize } from "@boffmedia/ui"

// labelled field wrapper: the primitive Field (names its control).
export { Field } from "@boffmedia/ui"

export const Input = React.forwardRef<
  HTMLInputElement,
  KitInputProps & { error?: boolean }
>(function Input({ className, error, ...props }, ref) {
  return (
    <KitInput
      ref={ref}
      className={cn(props.type === "number" && "font-mono", error && "border-bad", className)}
      {...props}
    />
  )
})

export interface SelectProps {
  value: string
  options: (string | { value: string; label: string })[]
  onChange: (value: string) => void
  "aria-label"?: string
  className?: string
  size?: InputSize
}

export function Select({ value, options, onChange, "aria-label": ariaLabel, className, size }: SelectProps) {
  const selectOptions: SelectOption[] = options.map((o) => {
    const v = typeof o === "object" ? o.value : o
    const l = typeof o === "object" ? o.label : o
    return { value: v, label: l }
  })

  return (
    <KitSelect
      value={value}
      options={selectOptions}
      onChange={onChange}
      aria-label={ariaLabel}
      className={className}
      size={size}
    />
  )
}
