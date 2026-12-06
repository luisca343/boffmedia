"use client"

import * as React from "react"
import { cn } from "../cn"

export type AvatarSize = "sm" | "md" | "lg"

export interface AvatarProps {
  /** Initials (or any glyph). Also the fallback when `src` is unset or fails. */
  children: React.ReactNode
  /** A picture. Falls back to `children` if it fails to load. */
  src?: string | null
  alt?: string
  /** 24 / 36 / 64 px. `sm` fits a 32px table row or a picker line. */
  size?: AvatarSize
  accent?: boolean
  /** Hue in degrees: tints the border, fill and glyph (the player-chip recipe). Overrides `accent`'s colours. */
  hue?: number
  /** Accent outline (a podium or "you" avatar). Wins over `hue`. */
  ring?: boolean
  className?: string
  style?: React.CSSProperties
}

const HUE =
  "border-[hsl(var(--avatar-h)_45%_45%)] bg-[color-mix(in_srgb,hsl(var(--avatar-h)_55%_45%)_22%,var(--panel))] text-[color-mix(in_srgb,hsl(var(--avatar-h)_70%_52%)_62%,var(--text))] [--cut-line:hsl(var(--avatar-h)_45%_45%)]"
const RING = "border-accent [--cut-line:var(--accent)]"

const SIZE: Record<AvatarSize, string> = {
  sm: "h-6 w-6 text-10 seal-4",
  md: "h-9 w-9 text-13 seal-8",
  lg: "h-16 w-16 text-22 seal-8",
}

export function Avatar({ children, src, alt = "", size = "md", accent, hue, ring, className, style }: AvatarProps) {
  const [broken, setBroken] = React.useState(false)
  const showImg = !!src && !broken
  return (
    <span
      style={hue == null ? style : ({ ...style, "--avatar-h": hue } as React.CSSProperties)}
      className={cn(
        "inline-grid place-items-center overflow-hidden border border-solid font-display font-bold uppercase leading-none shrink-0",
        "cut-seal cut-seal-edge",
        SIZE[size],
        accent
          ? "bg-accent border-accent [--cut-line:var(--accent)] text-accent-ink"
          : "bg-panel-2 border-line-2 [--cut-line:var(--line-2)]",
        hue != null && HUE,
        ring && RING,
        className,
      )}
    >
      {showImg ? (
        <img src={src!} alt={alt} onError={() => setBroken(true)} className="h-full w-full object-cover" />
      ) : (
        children
      )}
    </span>
  )
}

export interface AvatarGroupProps {
  items: (string | { label: string; accent?: boolean })[]
  max?: number
  size?: AvatarSize
}

export function AvatarGroup({ items, max = 5, size = "md" }: AvatarGroupProps) {
  const shown = items.slice(0, max)
  const extra = items.length - shown.length
  return (
    <span className="inline-flex [&>*]:-ml-[0.5625rem] [&>*:first-child]:ml-0">
      {shown.map((it, i) => {
        const o = typeof it === "string" ? { label: it } : it
        return (
          <Avatar key={i} size={size} accent={o.accent}>
            {o.label}
          </Avatar>
        )
      })}
      {extra > 0 && (
        <Avatar size={size} className="bg-panel font-mono font-semibold text-11 text-txt-muted">
          +{extra}
        </Avatar>
      )}
    </span>
  )
}
