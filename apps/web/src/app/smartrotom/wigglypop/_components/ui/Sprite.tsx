"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { useSpriteManifestStore } from "@/stores/spriteManifestStore"
import { getSpriteUrl } from "@/utils/spriteUtils"
import type { WpMon } from "../../_types/market.types"
import { typeTcClass } from "../../_utils/typeColors"
import { Icon } from "./Icon"

/**
 * A Pokémon sprite, resolved through the shared sprite manifest — the same
 * `id:form:palette` lookup (with its form/palette fallbacks) the PC and Pokédex use.
 * Deliberately not `next/image`: the manifest already resolves the URL and the
 * optimiser would resample pixel art.
 *
 * It subscribes to the manifest store rather than calling `getSpriteUrl`'s
 * `getState()` snapshot, so a whole grid fills in when the manifest lands instead of
 * staying blank until something else forces a re-render.
 */
export function Sprite({
  mon,
  className,
  hero = false,
  alt,
}: {
  mon: Pick<WpMon, "dex" | "form" | "palette" | "name">
  className?: string
  /** The detail page's big one: same pixels, deeper drop, floats. */
  hero?: boolean
  alt?: string
}) {
  const [failed, setFailed] = useState(false)
  const manifest = useSpriteManifestStore((s) => s.manifest)

  const src = manifest
    ? getSpriteUrl({ id: mon.dex, form: mon.form || "base", palette: mon.palette || "none" })
    : null

  if (!src || failed) {
    return (
      <span className={cn("flex items-center justify-center", className)}>
        <Icon name="package" size={hero ? 64 : 24} className="text-wp-ink-3/60" />
      </span>
    )
  }

  return (
    <img
      src={src}
      alt={alt ?? mon.name}
      draggable={false}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn(hero ? "wp-sprite-hero" : "wp-sprite", className)}
    />
  )
}

/**
 * The wall a sprite stands on («Chicle»): a flat wash of the Pokémon's first type
 * (`wp-twall` reads `--wp-tc`, set by the `wp-t-<type>` class), with a gold inset ring
 * when shiny. Composed once, here, because every surface that shows a Pokémon (card,
 * row, slot, thumb, cart line, order line) needs the exact same stack. The old dot
 * screen and rarity bursts are gone with the redesign: the card's own tags carry
 * shiny/legendary, and a wall that glows on every second card stops meaning anything.
 */
export function SpriteStage({
  mon,
  className,
  children,
}: {
  mon: Pick<WpMon, "dex" | "form" | "palette" | "name" | "shiny" | "legendary" | "types">
  className?: string
  /** Kept so existing call sites compile; the dot screen no longer exists. */
  dots?: boolean
  /** Badges, fav button, level pill — anything that sits over the sprite. */
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "wp-twall relative flex items-center justify-center",
        typeTcClass(mon.types[0]),
        mon.shiny && "wp-shiny",
        className,
      )}
    >
      {children}
    </div>
  )
}
