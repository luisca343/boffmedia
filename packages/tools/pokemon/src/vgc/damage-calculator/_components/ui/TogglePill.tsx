"use client"

import * as React from "react"
import { Chip } from "@boffmedia/ui"
import { cn } from "@boffmedia/ui/cn"
import { cssVars } from "./theme"

// wrap row for condition toggles.
export function PillRow({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-x-1.5 gap-y-1">{children}</div>
}

export interface TogglePillProps {
  selected?: boolean
  label: React.ReactNode
  /** Accent colour when pressed (defaults to brand accent). */
  tone?: string
  onClick?: () => void
  title?: string
}

// condition toggle (weather, terrain, screens…): a Chip, with the identity
// colour re-pointed on a wrapper (dc6) instead of a new primitive variant.
export function TogglePill({ selected, label, tone, onClick, title }: TogglePillProps) {
  const isSel = selected ?? false
  const style = tone
    ? cssVars({
        "--accent": tone,
        "--accent-fg": tone,
        "--accent-tint": `color-mix(in srgb, ${tone} 14%, transparent)`,
      })
    : undefined
  return (
    <span className="contents" title={title} style={style}>
      <Chip selected={isSel} size="sm" onClick={onClick} className={cn("px-2.5", tone && isSel && "text-accent-fg")}>
        {label}
      </Chip>
    </span>
  )
}
