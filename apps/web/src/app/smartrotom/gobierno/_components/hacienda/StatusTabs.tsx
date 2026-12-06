"use client"

import { Segmented, type SegOption, type SegVariant } from "../ui"

export type StatusTabOption = SegOption<string> & { count: number }

// Hacienda's status filter: the kit Segmented (aria-pressed buttons, no panels) in the hacienda hue.
export function StatusTabs({
  value,
  onChange,
  options,
  variant = "hacienda",
}: {
  value: string
  onChange: (v: string) => void
  options: StatusTabOption[]
  variant?: SegVariant
}) {
  return <Segmented value={value} onChange={onChange} options={options} variant={variant} />
}
