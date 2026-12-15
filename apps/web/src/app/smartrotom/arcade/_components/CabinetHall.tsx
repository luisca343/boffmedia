"use client"

import { useTranslations } from "next-intl"
import { useRetoStore } from "../_hooks/useRetoStore"
import { GAMES, type ArcadeGame } from "../_data/games"
import type { RetoGame } from "../_utils/retoStore"
import { CabinetCard, type CabinetRecord } from "./CabinetCard"

/**
 * The hall: the five cabinets in one row of the grid (two columns on a phone, three in
 * between, five wide), all the same height. Minería is another SmartRotom app and says so
 * on its own lamp instead of getting a card of a different kind.
 */
export function CabinetHall() {
  const t = useTranslations("arcade")
  const store = useRetoStore()

  // Lamp and marca come from this browser's store, and only for a game that keeps a reto.
  const recordOf = (game: ArcadeGame): CabinetRecord | undefined => {
    if (!game.retoUnit) return undefined
    const id = game.id as RetoGame
    const best =
      id === "squirdle" ? store.mark("squirdle")?.attempts : id === "voltorb" ? store.mark("voltorb")?.bank : undefined
    return { reto: store.reto(id), mark: best ? String(best) : "--" }
  }

  return (
    <section id="hall" aria-label={t("hall.ariaLabel")} className="scroll-mt-16">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-ar-display text-[20px] font-normal text-ar-ink">{t("hall.title")}</h2>
        <p className="font-ar text-[14px] text-ar-dim">{t("hall.subtitle")}</p>
      </div>
      <div className="grid grid-cols-2 items-stretch gap-4 arq-mid:grid-cols-3 arw-1100:grid-cols-5">
        {GAMES.map((game) => (
          <CabinetCard key={game.id} game={game} record={recordOf(game)} />
        ))}
      </div>
    </section>
  )
}
