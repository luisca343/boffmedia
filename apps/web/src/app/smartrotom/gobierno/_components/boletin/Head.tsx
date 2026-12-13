"use client"

import { useState } from "react"
import { cx } from "./controls"

export type HeadSize = 24 | 32 | 40 | 64 | 96

/**
 * A citizen's Minecraft head, pixelated, from the same render service as the legacy `ui/Avatar`.
 * `name` is null for an unknown person (a dashed empty frame); the head also falls back to it
 * when the service has no skin. The name is printed next to it, so the image is decorative.
 */
export function Head({ name, size = 32, className }: { name: string | null | undefined; size?: HeadSize; className?: string }) {
  const [failed, setFailed] = useState(false)
  const box = `h${size}`
  if (!name || failed) return <span className={cx("nohead", box, className)} aria-hidden="true" />
  return (
    // mc-heads renders on demand from a username: there is no static asset for next/image.
    <img
      className={cx("head", box, className)}
      src={`https://mc-heads.net/avatar/${encodeURIComponent(name)}/${size * 2}`}
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(true)}
    />
  )
}
