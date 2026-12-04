import * as React from "react"
import Link from "next/link"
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

export function PlayerAvatar({
  name,
  src,
  size = 34,
  ring,
}: {
  name: string
  src?: string | null
  size?: number
  /** Accent edge: podium places and the viewer. */
  ring?: boolean
}) {
  const initial = (name || "?").charAt(0).toUpperCase()
  const h = nameHue(name || "?")
  return (
    <span
      aria-hidden
      style={{ "--h": h, width: size, height: size, fontSize: size * 0.44 } as React.CSSProperties}
      className={cn(
        "relative grid flex-none place-items-center border border-solid font-display font-extrabold italic leading-none cut-seal cut-seal-edge [--cut:7px]",
        "bg-[color-mix(in_srgb,hsl(var(--h)_70%_50%)_16%,var(--panel-2))] text-[hsl(var(--h)_78%_62%)]",
        ring
          ? "border-accent [--cut-line:var(--accent)]"
          : "border-[color-mix(in_srgb,hsl(var(--h)_70%_50%)_40%,var(--line-2))] [--cut-line:color-mix(in_srgb,hsl(var(--h)_70%_50%)_40%,var(--line-2))]",
      )}
    >
      <ArtImage src={src} alt="" sizes={`${size}px`} className="h-full w-full" fallback={<span>{initial}</span>} />
    </span>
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
  className?: string
}

const SIZES = {
  sm: { ava: 26, name: "text-13" },
  md: { ava: 34, name: "text-15" },
  lg: { ava: 44, name: "text-18" },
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
  className,
}: PlayerChipProps) {
  const s = SIZES[size]
  const href = playerHref(handle)
  const label = (
    <span className="grid min-w-0">
      <span className={cn("flex min-w-0 items-center gap-2 font-display font-bold uppercase leading-[1.1] tracking-text", s.name)}>
        <span className={cn("truncate", href && "transition-colors duration-[140ms] group-hover/pc:text-accent-bright")}>{name}</span>
        {isYou && youLabel && (
          <span className="flex-none border border-solid border-accent-line bg-accent-soft px-1.5 py-[3px] font-mono text-9 font-semibold not-italic leading-none tracking-caps text-accent-bright">
            {youLabel}
          </span>
        )}
      </span>
      {sub != null && sub !== "" && (
        <span className="mt-[3px] truncate font-mono text-10/[1.2] font-medium uppercase tracking-caps text-txt-muted">{sub}</span>
      )}
    </span>
  )
  const body = (
    <>
      <PlayerAvatar name={name} src={avatarUrl} size={s.ava} ring={isYou || podium} />
      {label}
    </>
  )
  const base = cn("group/pc inline-flex min-w-0 items-center gap-2.5", className)
  if (!href) return <span className={base}>{body}</span>
  return (
    <Link href={href} className={cn(base, "no-underline focus-edge")}>
      {body}
    </Link>
  )
}
