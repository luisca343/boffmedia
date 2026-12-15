"use client"

import { useTranslations } from "next-intl"
import { useRetoStore } from "../_hooks/useRetoStore"
import { GAMES, type ArcadeGame } from "../_data/games"
import type { RetoGame } from "../_utils/retoStore"
import { formatTime } from "../typedoku/_utils/sudoku"
import { CabinetCard, type CabinetRecord } from "./CabinetCard"

/**
 * «Retos de hoy»: the five cabinets in one row of the grid (two columns on a phone, three in
 * between, five wide), all the same height. Minería is another SmartRotom app and says so
 * on its own lamp instead of getting a card of a different kind.
 */
export function CabinetHall() {
  const t = useTranslations("arcade")
  const store = useRetoStore()

  // Lamp and marca come from this browser's store, and only for a game that keeps a reto.
  const markOf = (id: RetoGame): string => {
    switch (id) {
      case "squirdle":
        return String(store.mark("squirdle")?.attempts ?? "--")
      case "voltorb":
        return String(store.mark("voltorb")?.bank ?? "--")
      case "typedoku": {
        const ms = store.mark("typedoku")?.ms
        return ms ? formatTime(ms) : "--"
      }
      case "puzle":
        return String(store.mark("puzle")?.moves ?? "--")
    }
  }
  const recordOf = (game: ArcadeGame): CabinetRecord | undefined => {
    if (!game.retoUnit) return undefined
    const id = game.id as RetoGame
    return { reto: store.reto(id), mark: markOf(id) }
  }

  // «n de 4 retos resueltos hoy»: only with a session, since a Práctica round resolves nothing.
  const retoGames = GAMES.filter((game) => game.retoUnit)
  const solved = retoGames.filter((game) => store.reto(game.id as RetoGame) === "resuelto").length
  const count = store.uuid && store.ready ? t("hall.count", { count: solved, total: retoGames.length }) : null

  return (
    <section id="hall" aria-label={t("hall.ariaLabel")} className="scroll-mt-16">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-ar-display text-[20px] font-normal text-ar-ink">{t("hall.title")}</h2>
        <p className="font-ar text-[14px] text-ar-dim">
          {count && <span className="font-bold text-ar-ink">{count} · </span>}
          {t("hall.subtitle")}
        </p>
      </div>
      <div className="grid grid-cols-2 items-stretch gap-4 arq-mid:grid-cols-3 arw-1100:grid-cols-5">
        {GAMES.map((game) => (
          <CabinetCard key={game.id} game={game} record={recordOf(game)} />
        ))}
      </div>
    </section>
  )
}
