"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { GAMES } from "../_data/games"
import { CabinetCard } from "./CabinetCard"
import { Icon, PixelArt } from "./ui"

/** Minería is another SmartRotom app: it gets its own slim card, not a cabinet. */
const MORE_ID = "mina"

/**
 * The hall: the four arcade cabinets (two columns under 640px, four from
 * there, all the same height) and, under them, the way out to Minería.
 */
export function CabinetHall() {
  const t = useTranslations("arcade")
  const cabinets = GAMES.filter((g) => g.id !== MORE_ID)
  const more = GAMES.find((g) => g.id === MORE_ID)

  return (
    <>
      <section id="hall" aria-label={t("hall.ariaLabel")} className="scroll-mt-16">
        <h2 className="mb-2 font-ar-display text-[0.8125rem] uppercase tracking-[0.1em] text-ar-ink min-[1100px]:mb-3.5 min-[1100px]:text-lg">
          {t("hall.title")}
        </h2>
        <div className="grid grid-cols-2 items-stretch gap-x-3 gap-y-4 px-1 sm:grid-cols-4 sm:gap-x-3.5 min-[1100px]:gap-[1.375rem]">
          {cabinets.map((game) => (
            <CabinetCard key={game.id} game={game} />
          ))}
        </div>
      </section>

      {more && (
        <section aria-label={t("hall.moreAria")} className="mt-4 min-[1100px]:mt-6">
          <h2 className="mb-2 font-ar-display text-[0.8125rem] uppercase tracking-[0.1em] text-ar-ink min-[1100px]:mb-3.5 min-[1100px]:text-lg">
            {t("hall.moreTitle")}
          </h2>
          <Link
            href={more.href}
            aria-label={t("hall.play", { game: t(more.titleKey), tagline: t("hall.moreDescription") })}
            className="ar-lift grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-ar-amber/40 bg-[rgb(12_6_38/.8)] p-2 pr-3 text-left hover:border-ar-amber min-[1100px]:grid-cols-[6rem_minmax(0,1fr)_auto] min-[1100px]:gap-4 min-[1100px]:p-3 min-[1100px]:pr-[1.125rem]"
          >
            <span className="ar-crt grid aspect-[4/3] place-items-center rounded-lg [--ar-c:var(--ar-amber)]">
              <span className="relative z-[1] inline-flex">
                <PixelArt sprite={more.art} scale={2} style={{ filter: "drop-shadow(0 0 6px rgb(var(--ar-c)))" }} />
              </span>
            </span>
            <span className="flex min-w-0 flex-col leading-snug">
              <b className="font-ar-display text-[0.75rem] text-ar-amber min-[1100px]:text-sm">{t(more.titleKey)}</b>
              <span className="text-[0.75rem] text-ar-ink-muted min-[1100px]:text-[0.8125rem]">
                {t("hall.moreDescription")}
              </span>
            </span>
            <Icon.Chevron s={18} className="text-ar-amber" />
          </Link>
        </section>
      )}
    </>
  )
}
