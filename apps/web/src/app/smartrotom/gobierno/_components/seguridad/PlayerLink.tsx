"use client"

// Every player name/avatar in Gobierno routes through here so it always opens the citizen
// dossier. When a record has no identified player yet (an unassigned denuncia — the accused
// is optional on the real DTO), it renders a neutral, non-interactive placeholder instead of
// guessing a name (or the caller's own `fallback`).
import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Avatar } from "../ui"
import { useGobiernoUi } from "../../_stores/useGobiernoUi"
import type { PlayerRef } from "../../_types"

export function PlayerLink({
  player,
  size = 32,
  sub,
  className = "",
  nameClassName,
  label,
  avatarOnly = false,
  "aria-label": ariaLabel,
  disabled = false,
  stopPropagation = true,
  fallback,
}: {
  player: PlayerRef | null | undefined
  size?: number
  sub?: string
  className?: string
  /** Replaces the default name style (size/weight/colour). */
  nameClassName?: string
  /** Visible text next to the avatar when it differs from the username. */
  label?: ReactNode
  /** Only the avatar is shown; give an `aria-label` so the button has a name. */
  avatarOnly?: boolean
  "aria-label"?: string
  /** Renders the same look, not focusable, without hover. */
  disabled?: boolean
  /**
   * Stops the click from also toggling a row this sits inside (Denuncias, Patrullas both
   * wrap their card in a click target): opening the dossier never fires a second interaction.
   */
  stopPropagation?: boolean
  /** Shown instead of the default "sin identificar" placeholder when there is no player. */
  fallback?: ReactNode
}) {
  const t = useTranslations("gobierno")
  const openDossier = useGobiernoUi((s) => s.openDossier)

  if (!player) {
    if (fallback) return <>{fallback}</>
    return (
      <div className={`flex items-center gap-2.5 ${className}`}>
        <div
          className="flex-none rounded-[4px] border border-dashed border-gt-line-strong bg-gt-paper-1"
          style={{ width: size, height: size }}
        />
        <span className="text-[0.8125rem] italic text-gt-ink-400">{t("denuncias.sinIdentificar")}</span>
      </div>
    )
  }

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={(e) => {
        if (stopPropagation) e.stopPropagation()
        openDossier(player.uuid)
      }}
      className={`group flex min-h-6 min-w-6 items-center gap-2.5 rounded-gt-sm text-left transition-transform disabled:pointer-events-none disabled:opacity-50 ${
        disabled ? "" : "hover:-translate-y-px active:translate-y-0 motion-reduce:hover:translate-y-0"
      } ${className}`}
    >
      <Avatar user={player.username} size={size} alt={avatarOnly ? undefined : ""} />
      {!avatarOnly && (
        <span className="min-w-0">
          <span
            className={`block truncate group-hover:underline ${
              nameClassName ?? "font-gt-display text-[0.9375rem] font-bold text-gt-ink-900"
            }`}
          >
            {label ?? player.username}
          </span>
          {sub && <span className="block truncate font-gt-mono text-[0.6875rem] text-gt-ink-400">{sub}</span>}
        </span>
      )}
    </button>
  )
}
