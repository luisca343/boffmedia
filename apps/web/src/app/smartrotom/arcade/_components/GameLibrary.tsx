"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { GAME_CATEGORY_KEYS, GAMES } from "../_data/games"
import { CabinetCard } from "./CabinetCard"
import { SectionTitle, Segmented } from "./ui"

/** The cabinet grid, filterable by category. */
export function GameLibrary() {
  const t = useTranslations("arcade")
  const [category, setCategory] = useState(GAME_CATEGORY_KEYS[0])
  const shown = category === GAME_CATEGORY_KEYS[0] ? GAMES : GAMES.filter((g) => g.categoryKey === category)

  return (
    <section>
      <SectionTitle
        kicker={t("home.library", { count: GAMES.length })}
        title={t("home.arcadeGames")}
        accent="cyan"
        right={
          <Segmented
            label={t("home.categoryFilter")}
            value={category}
            onChange={setCategory}
            options={GAME_CATEGORY_KEYS.map((c) => ({ value: c, label: t(c) }))}
          />
        }
      />
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((game) => (
          <CabinetCard key={game.id} game={game} />
        ))}
      </div>
    </section>
  )
}
