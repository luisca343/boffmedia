"use client"

import type { ReactNode } from "react"
import { Button } from "@boffmedia/ui"
import { cn } from "@boffmedia/ui/cn"

export interface PreviewButtonProps {
  /** Pressed state of a toggle. Leave undefined for a plain action button. */
  selected?: boolean
  onClick: () => void
  disabled?: boolean
  title?: string
  children: ReactNode
}

/**
 * Toolbar button for the preview header. A plain action is a quiet ghost
 * Button; a toggle (`selected` defined) keeps `aria-pressed` and takes the
 * accent frame while on. Button, not Chip: the preview bar needs `title` and
 * `disabled`, which Chip does not carry.
 */
export function PreviewButton({ selected, onClick, disabled, title, children }: PreviewButtonProps) {
  const pressed = selected
  return (
    <Button
      size="sm"
      voice="quiet"
      variant={pressed ? "default" : "ghost"}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={pressed === undefined ? undefined : pressed}
      className={cn(pressed && "text-accent-bright [--cut-line:var(--accent)]")}
    >
      {children}
    </Button>
  )
}
