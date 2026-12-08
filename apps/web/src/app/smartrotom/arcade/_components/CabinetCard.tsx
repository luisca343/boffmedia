import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { ArcadeGame, GameAccent } from "../_data/games"
import { PixelArt } from "./ui"

export interface CabinetCardProps {
  game: ArcadeGame
  /** Drop the control panel and the blurb: the in-game and desktop sizes. */
  compact?: boolean
}

// The accent sets one custom property, --ar-c (an rgb triplet), and everything
// on the cabinet reads it: marquee, CRT glow, sprite, base. Five literal
// entries, never an interpolated class.
const ACCENT: Record<GameAccent, string> = {
  cyan: "[--ar-c:var(--ar-cyan)]",
  magenta: "[--ar-c:var(--ar-magenta-2)]",
  violet: "[--ar-c:var(--ar-violet-2)]",
  amber: "[--ar-c:var(--ar-amber)]",
  lime: "[--ar-c:var(--ar-lime)]",
}

/**
 * A game as an arcade cabinet: lit marquee, a CRT showing the sprite in a
 * bezel, a control panel, a base with the category. The whole machine is one
 * link, so the screen reader hears a single "Jugar a X. Blurb." and a keyboard
 * user gets a single stop.
 */
export function CabinetCard({ game, compact }: CabinetCardProps) {
  const t = useTranslations("arcade")
  const title = t(game.titleKey)
  const tagline = t(game.taglineKey)

  return (
    <Link
      href={game.href}
      aria-label={t("hall.play", { game: title, tagline })}
      className={cn(
        "group flex flex-col rounded-xl text-center transition-transform duration-200 hover:-translate-y-1.5 focus-visible:-translate-y-1.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        ACCENT[game.accent],
      )}
    >
      <span
        className={cn(
          "mx-1.5 block rounded-t-[10px] border-2 border-b-0 border-[rgb(var(--ar-c))] bg-[#12072e] px-1.5 text-center font-ar-display text-[0.6875rem] leading-snug text-[rgb(var(--ar-c))]",
          "py-1.5 [text-shadow:0_0_10px_rgb(var(--ar-c))] shadow-[0_0_18px_rgb(var(--ar-c)/.45),inset_0_0_14px_rgb(var(--ar-c)/.3)]",
          !compact && "min-[1100px]:mx-2.5 min-[1100px]:py-[0.6875rem]",
        )}
      >
        {title}
      </span>

      <span className={cn("ar-bezel block p-2", !compact && "min-[1100px]:p-3")}>
        <span
          className={cn(
            "ar-crt grid aspect-[16/9] place-items-center rounded-[14px/10px] transition-shadow",
            "group-hover:shadow-[inset_0_0_26px_#000,0_0_22px_rgb(var(--ar-c)/.55)] group-focus-visible:shadow-[inset_0_0_26px_#000,0_0_22px_rgb(var(--ar-c)/.55)]",
            !compact && "min-[1100px]:aspect-[4/3]",
          )}
        >
          <span className={cn("relative z-[1] inline-flex", !compact && "min-[1100px]:scale-125")}>
            <PixelArt
              sprite={game.art}
              scale={compact ? 4 : 5}
              style={{ filter: "drop-shadow(0 0 8px rgb(var(--ar-c)))" }}
            />
          </span>
        </span>
      </span>

      {!compact && (
        <span
          aria-hidden
          className="mx-[-0.375rem] hidden h-[2.125rem] items-center justify-center gap-2.5 rounded border-2 border-[#3a2380] bg-[linear-gradient(180deg,#2d1868,#1a0d44)] min-[1100px]:flex"
        >
          <i className="mr-3.5 h-4 w-2 rounded bg-ar-ink" />
          <i className="h-2.5 w-2.5 rounded-full bg-[rgb(var(--ar-c))]" />
          <i className="h-2.5 w-2.5 rounded-full bg-[rgb(var(--ar-c))]" />
        </span>
      )}

      <span className="flex flex-1 flex-col gap-1 rounded-b-md border-2 border-t-0 border-[#3a2380] bg-[linear-gradient(180deg,#150a38,#0a0420)] px-2 pb-2 pt-1.5 min-[1100px]:pb-3.5 min-[1100px]:pt-3">
        <em className="font-ar-mono text-[0.75rem] font-bold not-italic text-[rgb(var(--ar-c))]">
          {t(game.categoryKey)}
        </em>
        {!compact && (
          <span className="hidden text-[0.8125rem] leading-snug text-ar-ink-muted min-[1100px]:block">{tagline}</span>
        )}
      </span>
    </Link>
  )
}
