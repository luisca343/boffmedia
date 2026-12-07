"use client"

import { useState } from "react"
import { cx } from "./cx"

type AvatarSize = 24 | 40 | 48 | 64 | 96
type AvatarKind = "player" | "external"

/** Initials size per avatar size (11 px is the kit's floor). */
const INITIALS: Record<AvatarSize, string> = {
  24: "text-mtb-min font-semibold",
  40: "text-mtb-body font-semibold",
  48: "text-mtb-body font-semibold",
  64: "text-mtb-row",
  96: "text-mtb-row",
}
const BOX: Record<AvatarSize, string> = {
  24: "h-6 w-6",
  40: "h-10 w-10",
  48: "h-12 w-12",
  64: "h-16 w-16",
  96: "h-24 w-24",
}

/**
 * Square heads are Boffmedia players, round avatars are everyone else (D-10).
 * `kind` is required so the seam stays visible at every call site. Alt follows
 * D-22: the name when the avatar stands alone, empty when the visible name sits
 * in the same link (`decorative`).
 */
export function Avatar({
  kind,
  size,
  src,
  name,
  decorative,
  className,
}: {
  kind: AvatarKind
  size: AvatarSize
  src?: string
  name: string
  decorative?: boolean
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const shape = kind === "player" ? "rounded-mtb-sm" : "rounded-full"
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? ""
  const box = cx("shrink-0 overflow-hidden bg-mtb-avatar", BOX[size], shape, className)

  if (src && !failed) {
    return (
      <span className={box}>
        <img
          src={src}
          alt={decorative ? "" : name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </span>
    )
  }
  return (
    <span
      className={cx("grid place-items-center text-mtb-ink", box, INITIALS[size])}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": name })}
    >
      {initial}
    </span>
  )
}
