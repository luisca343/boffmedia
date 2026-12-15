import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { ArcadeGame } from "../_data/games"
import type { RetoStatus } from "../_utils/retoStore"
import { Led } from "./ui"

/** What the local store knows about today's round of a game that keeps a reto. */
export interface CabinetRecord {
  reto: RetoStatus | undefined
  /** The marca figure, `--` when there is none yet. */
  mark: string
}

export interface CabinetCardProps {
  game: ArcadeGame
  /** Drop the blurb: the in-game and desktop sizes. */
  compact?: boolean
  /** Only for a game with a `retoUnit`: its lamp and marca. Other cabinets draw neither. */
  record?: CabinetRecord
}

/**
 * A game as a painted arcade cabinet: lit marquee with its title, a screen showing the
 * game in coloured cells, a control deck and a plate with the category. The whole machine
 * is one link, so the screen reader hears a single "Jugar a X. Blurb." and a keyboard user
 * gets a single stop. A game from another SmartRotom app carries a lamp saying it opens
 * apart; the others carry no lamp and no counter until they have a real record to show.
 */
export function CabinetCard({ game, compact, record }: CabinetCardProps) {
  const t = useTranslations("arcade")
  const title = t(game.titleKey)
  const tagline = t(game.taglineKey)
  const rec = game.retoUnit ? record : undefined
  const lamp = rec?.reto === "resuelto" ? "solved" : rec?.reto === "fallado" ? "failed" : "pending"
  const unit = game.retoUnit ? t(`hall.markUnit.${game.retoUnit}`) : ""
  const aria = rec
    ? t("hall.playReto", {
        game: title,
        tagline,
        state: t(`hall.lamp.${lamp}`),
        mark: rec.mark === "--" ? t("hall.noMark") : t("hall.markIs", { mark: rec.mark, unit }),
      })
    : t("hall.play", { game: title, tagline })

  return (
    <Link
      href={game.href}
      aria-label={aria}
      className={cn("ar-cab no-underline", game.cabinetClass)}
    >
      <span className="ar-cab-top">
        <i aria-hidden className="ar-bulbs ar-bulbs-sm" />
        <b className="font-ar-display text-[18px] font-normal leading-tight">{title}</b>
      </span>

      <span className="ar-cab-scr">
        <span aria-hidden className={game.screenClass}>
          {game.cells.map(([cls, text], i) => (
            <i key={i} className={cls}>
              {text}
            </i>
          ))}
        </span>
      </span>

      <span aria-hidden className="ar-cab-ctl">
        {game.controls.map((cls, i) => (
          <i key={i} className={cls} />
        ))}
      </span>

      <span className="ar-cab-info">
        <em className="font-ar text-[13px] font-bold not-italic text-[#fff3d6]">{t(game.categoryKey)}</em>
        {!compact && <span className="font-ar text-[13px] leading-snug text-[#f6e3c8]">{tagline}</span>}
        {game.external && (
          <span className="ar-lamp" data-tone="out">
            {t("hall.opensApart")}
          </span>
        )}
        {rec && (
          <>
            <span className="ar-lamp" data-tone={lamp === "solved" ? "ok" : lamp === "failed" ? "out" : undefined}>
              {t(`hall.lamp.${lamp}`)}
            </span>
            <Led
              size="sm"
              label={t("hall.markLabel", { unit })}
              value={rec.mark}
              className="w-full justify-between"
            />
          </>
        )}
      </span>
    </Link>
  )
}
