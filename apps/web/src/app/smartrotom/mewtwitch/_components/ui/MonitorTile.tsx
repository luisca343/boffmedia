import Link from "next/link"
import type { ReactNode } from "react"
import { Avatar, type AvatarKind } from "./Avatar"
import { cx } from "./cx"
import { LiveTag, StatusTag } from "./LiveTag"

interface MonitorTileProps {
  href: string
  /** Channel name; also names the whole link. */
  name: string
  /** Full accessible name, e.g. "Entrar al directo de <canal>". */
  ariaLabel: string
  /** `player` draws the square head (D-42), `external` the round one. */
  avatarKind: AvatarKind
  avatarSrc?: string
  /** The 16:9 thumbnail. */
  thumbnailSrc?: string
  title: string
  /** Live: "EN VIVO", with `viewers`. Scheduled: "Programado" plus the `when` text. */
  variant?: "live" | "scheduled"
  liveLabel?: string
  /** Viewer count already formatted, shown in mono. */
  viewers?: string
  /** Scheduled variant: the day and time in the viewer's locale. */
  when?: string
  scheduledLabel?: string
  /** After the name, e.g. the BOFF badge. */
  badge?: ReactNode
  className?: string
}

/**
 * One monitor of the wall: a single link (D-22), a 16:9 thumbnail under a 3 px
 * tally (red live, grey scheduled) with its tag, then avatar, name, viewers and
 * a one-line title. No pulse, no glow.
 */
export function MonitorTile({
  href,
  name,
  ariaLabel,
  avatarKind,
  avatarSrc,
  thumbnailSrc,
  title,
  variant = "live",
  liveLabel,
  viewers,
  when,
  scheduledLabel,
  badge,
  className,
}: MonitorTileProps) {
  const scheduled = variant === "scheduled"
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={cx(
        "group block min-w-0 text-mtw-ink transition-colors hover:text-mtw-ink",
        className,
      )}
    >
      <span
        className={cx(
          "relative block aspect-video overflow-hidden border-t-mtw-tally bg-mtw-surface",
          scheduled ? "border-t-mtw-pending" : "border-t-mtw-live",
        )}
      >
        {thumbnailSrc ? (
          <img
            src={thumbnailSrc}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="block h-full w-full object-cover"
          />
        ) : null}
        <span className="absolute left-2 top-2 flex items-center gap-1.5">
          {scheduled ? (
            <>
              {when ? <StatusTag tone="pending">{when}</StatusTag> : null}
              {scheduledLabel ? <StatusTag tone="pending">{scheduledLabel}</StatusTag> : null}
            </>
          ) : liveLabel ? (
            <LiveTag>{liveLabel}</LiveTag>
          ) : null}
        </span>
      </span>
      <span className="mt-2 flex items-center gap-2">
        <Avatar kind={avatarKind} size={28} src={avatarSrc} name={name} decorative />
        <span className="min-w-0 flex-1 truncate font-mtw text-mtw-name">{name}</span>
        {badge}
        {!scheduled && viewers ? <span className="font-mtw-mono text-mtw-num text-mtw-ink-2">{viewers}</span> : null}
      </span>
      <span className="mt-1 block truncate font-mtw text-mtw-meta text-mtw-ink-2 group-hover:text-mtw-ink">{title}</span>
    </Link>
  )
}
