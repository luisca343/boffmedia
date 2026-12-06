"use client"

import * as React from "react"
import Link from "next/link"
import { Avatar, CAPTION } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { ArtImage } from "@/components/boffmedia/ui/tools/ArtImage"

// The one way a player appears anywhere in Comunidad: leaderboard rows,
// event boards, tournament entrants, forum members, profile trophies.
// Always the same seal avatar + display name, and always a link to the
// public profile (/u/<handle>) when the player has one. «You» gets the
// accent edge so your own standing reads at a glance on every page.

export function playerHref(handle?: string | null): string | null {
  return handle ? `/u/${encodeURIComponent(handle)}` : null
}

/** Stable hue per name so a player keeps the same colour on every page. */
function nameHue(name: string): number {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360
  return h
}

/** Avatar size for a pixel size asked by an older call site: sm 24 / md 36 / lg 64. */
function avatarSizeOf(px: number): "sm" | "md" | "lg" {
  return px <= 28 ? "sm" : px <= 44 ? "md" : "lg"
}

/** The player avatar: `Avatar` with the name's hue. A thin adapter kept for call sites that pass a pixel size. */
export function PlayerAvatar({
  name,
  src,
  size = 36,
  ring,
  hue,
}: {
  name: string
  src?: string | null
  /** Snapped to the Avatar ladder: up to 28 -> sm (24), up to 44 -> md (36), else lg (64). */
  size?: number
  /** Accent edge: podium places and the viewer. */
  ring?: boolean
  /** Overrides the hue derived from the name. */
  hue?: number
}) {
  const initial = (name || "?").charAt(0).toUpperCase()
  return (
    <Avatar size={avatarSizeOf(size)} hue={hue ?? nameHue(name || "?")} ring={ring} src={null} alt="" className="relative font-extrabold italic">
      <ArtImage src={src} alt="" sizes={`${size}px`} className="h-full w-full" fallback={<span>{initial}</span>} />
    </Avatar>
  )
}

export interface PlayerChipProps {
  name: string
  handle?: string | null
  avatarUrl?: string | null
  /** Second line: rank, role, record, "hace 2 h"… */
  sub?: React.ReactNode
  size?: "sm" | "md" | "lg"
  /** The signed-in viewer — accent edge + «Tú» tag. */
  isYou?: boolean
  youLabel?: string
  /** Podium place — accent edge on the avatar. */
  podium?: boolean
  /** Avatar hue in degrees. Default: derived from the name (stable per player). */
  hue?: number
  /** When the chip is a profile link: called with the href (after preventDefault) instead of navigating, e.g. to close a panel first. */
  onOpen?: (href: string) => void
  /** Pinned to the avatar's bottom-right corner (an online dot, a status mark). */
  badge?: React.ReactNode
  className?: string
}

const SIZES = {
  sm: { ava: 24, name: "text-13" },
  md: { ava: 36, name: "text-15" },
  lg: { ava: 64, name: "text-18" },
} as const

export function PlayerChip({
  name,
  handle,
  avatarUrl,
  sub,
  size = "md",
  isYou,
  youLabel,
  podium,
  hue,
  onOpen,
  badge,
  className,
}: PlayerChipProps) {
  const s = SIZES[size]
  const href = playerHref(handle)
  const label = (
    <span className="grid min-w-0">
      <span className={cn("flex min-w-0 items-center gap-2 font-display font-bold uppercase leading-[1.1] tracking-text", s.name)}>
        <span className={cn("truncate", href && "transition-colors duration-fast group-hover/pc:text-accent-bright")}>{name}</span>
        {isYou && youLabel && (
          <span className={cn(CAPTION, "flex-none border border-solid border-accent-line bg-accent-soft px-1.5 py-[3px] not-italic text-accent-bright")}>
            {youLabel}
          </span>
        )}
      </span>
      {sub != null && sub !== "" && (
        <span className={cn(CAPTION, "mt-[3px] truncate text-txt-muted")}>{sub}</span>
      )}
    </span>
  )
  const avatar = <PlayerAvatar name={name} src={avatarUrl} size={s.ava} ring={isYou || podium} hue={hue} />
  const body = (
    <>
      {badge != null ? (
        <span className="relative inline-flex flex-none">
          <span aria-hidden="true" className="inline-flex">{avatar}</span>
          <span className="absolute -bottom-0.5 -right-0.5 inline-flex">{badge}</span>
        </span>
      ) : (
        <span aria-hidden="true" className="inline-flex flex-none">{avatar}</span>
      )}
      {label}
    </>
  )
  const base = cn("group/pc inline-flex min-w-0 items-center gap-2.5", className)
  if (!href) return <span className={base}>{body}</span>
  return (
    <Link
      href={href}
      className={cn(base, "no-underline focus-ring")}
      onClick={
        onOpen
          ? (e) => {
              e.preventDefault()
              onOpen(href)
            }
          : undefined
      }
    >
      {body}
    </Link>
  )
}
