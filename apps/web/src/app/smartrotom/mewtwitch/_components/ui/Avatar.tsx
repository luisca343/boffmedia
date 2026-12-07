"use client"

import { useState } from "react"
import { cx } from "./cx"

type AvatarSize = 28 | 40 | 56
export type AvatarKind = "player" | "external"

const BOX: Record<AvatarSize, string> = {
  28: "h-7 w-7",
  40: "h-10 w-10",
  56: "h-14 w-14",
}
/** Initials size per avatar size (11 px is the kit's floor). */
const INITIALS: Record<AvatarSize, string> = {
  28: "text-[11px] font-semibold",
  40: "text-mtw-meta font-semibold",
  56: "text-mtw-name",
}

/**
 * Square heads are Boffmedia players, round avatars are everyone else (D-10).
 * `kind` is required so the seam stays visible at every call site. Alt follows
 * D-22: the name when the avatar stands alone, empty when the visible name sits
 * in the same link (`decorative`). `live` adds the 10 px live mark ringed with
 * the parent surface; the caller always pairs it with a number or a word in the
 * same row and in the accessible name.
 */
export function Avatar({
  kind,
  size,
  src,
  name,
  decorative,
  live,
  className,
}: {
  kind: AvatarKind
  size: AvatarSize
  src?: string
  name: string
  decorative?: boolean
  live?: boolean
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const shape = kind === "player" ? "rounded-mtw" : "rounded-full"
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? ""
  const box = cx("shrink-0 overflow-hidden bg-mtw-avatar", BOX[size], shape)

  const head =
    src && !failed ? (
      <span className={box}>
        <img
          src={src}
          alt={decorative ? "" : name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="block h-full w-full object-cover"
        />
      </span>
    ) : (
      <span
        className={cx("grid place-items-center text-mtw-ink", box, INITIALS[size])}
        {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": name })}
      >
        {initial}
      </span>
    )

  return (
    <span className={cx("relative inline-block shrink-0", BOX[size], className)}>
      {head}
      {live && (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-mtw-live ring-2 ring-mtw-surface"
        />
      )}
    </span>
  )
}
