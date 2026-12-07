"use client"

import { useTranslations } from "next-intl"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useTopGames } from "../_hooks/useTwitch"
import { MEWTWITCH_BASE } from "../_utils/twitch"
import { RegionPanel } from "./RegionPanel"
import { CategoryTile, TextLink, TilesSkeleton } from "./ui"

/** The home's 'Categorías' strip: eight tiles (games/top first=8) and a link to all of them. */
export function CategoryRail() {
  const t = useTranslations("mewtwitch.home")
  const ts = useTranslations("mewtwitch.states")
  const online = useOnline()
  const games = useTopGames(8)
  const items = games.data?.pages[0]?.items ?? []
  const state = toRegionState(games, items.length === 0, online)

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="m-0 font-mtw-display text-mtw-h2 text-mtw-ink">{t("categories")}</h2>
        <TextLink href={`${MEWTWITCH_BASE}/categories`}>{t("seeAll")}</TextLink>
      </div>
      {state.kind === "loading" && <TilesSkeleton label={ts("loadingCategories")} />}
      {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
      {state.kind === "empty" && <p className="m-0 text-mtw-body text-mtw-ink-3">{t("categoriesEmpty")}</p>}
      {state.kind === "ready" && (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(120px,100%),1fr))]">
          {items.map((g) => (
            <CategoryTile key={g.id} game={g} />
          ))}
        </div>
      )}
    </section>
  )
}
