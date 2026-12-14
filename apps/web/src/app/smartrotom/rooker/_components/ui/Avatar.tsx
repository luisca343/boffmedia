"use client"

import { useState, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { minecraftAvatarUrl } from "@boffmedia/asset-paths"
import type { RookerAuthor, RookerInstitution } from "../../_types"
import { Icon } from "./Icon"
import { Sprite } from "./Sprite"

/** The glyph an institution wears instead of a head (they are not Minecraft accounts). */
const INSTITUTION_ICON: Record<RookerInstitution, "shield" | "trophy"> = {
  gobierno: "shield",
  liga: "trophy",
}

/**
 * A trainer's face.
 *
 * The face is NOT a Pokémon: a SmartRotom user IS a Minecraft account, and their skin
 * is already their identity in ChatApp, the calls overlay and the Pasaporte. So the face
 * is the real head render (`mc-heads.net/avatar/<uuid>`, the URL the rest of SmartRotom
 * uses). The Pokémon is the trainer's partner: in Plumaje it rides as a small badge on
 * the head's corner, in Clásico it is left out and the head is a circle.
 *
 * The shape comes from the style, not from this component: `rounded-rk-head` reads
 * `--rk-rh` (a rounded square in Plumaje, a circle in Clásico), and the partner badge is
 * hidden by a descendant selector on the scope root.
 *
 * An institution's house account (Gobierno, Liga Boff) is not a Minecraft account, so it
 * has no head to fetch: it wears its glyph on an accent tile, same shape as every head.
 *
 * Rendered as a `span`, not a `button`, so it can nest inside the clickable rows and
 * post cards that already own the click — a button inside a button is invalid HTML and
 * React will not hydrate it.
 */
export interface AvatarProps {
  user: Pick<RookerAuthor, "uuid" | "username" | "partnerPokemonId"> & { institution?: RookerInstitution | null }
  size?: number
  /** The partner badge (Plumaje) and the soft ring (Clásico). Off inside dense facepiles. */
  ring?: boolean
  onClick?: () => void
  className?: string
}

export function Avatar({ user, size = 44, ring = true, onClick, className }: AvatarProps) {
  const [failed, setFailed] = useState(false)
  const t = useTranslations("rooker")
  const interactive = Boolean(onClick)
  // The partner only fits beside a head big enough to carry it (the design hides it
  // under 36px and on the 88px profile head).
  const institution = user.institution ?? null
  const badge = ring && !institution && user.partnerPokemonId != null && size >= 36 && size < 80 ? Math.round(size * 0.55) : 0

  return (
    <span
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? t("avatar.profileOfAriaLabel", { username: user.username }) : undefined}
      onClick={
        interactive
          ? (e) => {
              // The row underneath is clickable too; without this the avatar would
              // open the post AND the profile.
              e.stopPropagation()
              onClick?.()
            }
          : undefined
      }
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                e.stopPropagation()
                onClick?.()
              }
            }
          : undefined
      }
      className={cn(
        "relative block flex-none rounded-rk-head bg-rk-elevated",
        ring && "[.rk-app[data-style='clasico']_&]:shadow-[0_0_0_2px_rgb(var(--rk-accent)/.55)]",
        interactive && "cursor-pointer",
        className,
      )}
      style={{ width: size, height: size } as CSSProperties}
    >
      {institution ? (
        <span
          title={user.username}
          className="grid h-full w-full place-items-center rounded-[inherit] bg-rk-accent text-rk-accent-fg"
        >
          <Icon name={INSTITUTION_ICON[institution]} size={Math.round(size * 0.52)} fill />
        </span>
      ) : failed ? (
        // The head service is a third party; when it is down the timeline still has
        // to render, so the initial stands in rather than a broken-image glyph.
        <span
          className="grid h-full w-full place-items-center rounded-[inherit] bg-rk-accent/15 font-bold uppercase text-rk-accent-ink"
          style={{ fontSize: Math.max(11, Math.round(size * 0.42)) }}
        >
          {(user.username || "?").charAt(0)}
        </span>
      ) : (
        <img
          src={minecraftAvatarUrl(user.uuid)}
          alt={user.username}
          width={size}
          height={size}
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
          className="block h-full w-full rounded-[inherit] object-cover [image-rendering:pixelated]"
        />
      )}
      {badge > 0 && (
        <span
          className="absolute -bottom-[7px] -right-[7px] block overflow-hidden rounded-[7px] border-2 border-rk-bg bg-rk-elevated [.rk-app[data-style='clasico']_&]:hidden"
          style={{ width: badge, height: badge }}
          aria-hidden="true"
        >
          <Sprite dex={user.partnerPokemonId as number} size={Math.round(badge * 1.5)} className="-m-[25%] max-w-none" />
        </span>
      )}
    </span>
  )
}
