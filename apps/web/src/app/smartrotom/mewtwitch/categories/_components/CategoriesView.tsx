"use client"

import { useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { intlLocale } from "@boffmedia/ui/locale"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useTopGames } from "../../_hooks/useTwitch"
import { RegionPanel } from "../../_components/RegionPanel"
import { useTwitchStatus } from "../../_components/shell/status"
import { ServerCategories } from "./ServerCategories"
import { Button, CategoryTile, Chip, SearchField, StatePanel, TilesSkeleton } from "../../_components/ui"

const PAGE = 16

/**
 * Twitch-Categories (S-43): the h1, a filter over the tiles already loaded, the
 * Popularidad / Nombre sort (`?sort=name`) and 'Todas', a 3:4 grid with
 * 'Cargar 16 más'. No counts, bars or rank: Twitch sends none (AM-03). Above
 * 'Todas', the server's own block: categories with people of Boffmedia live.
 */
export function CategoriesView() {
  const t = useTranslations("mewtwitch.categories")
  const ts = useTranslations("mewtwitch.states")
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const online = useOnline()
  const games = useTopGames(PAGE)
  const [filter, setFilter] = useState("")
  const byName = params.get("sort") === "name"

  const seen = new Set<string>()
  const all = (games.data?.pages ?? []).flatMap((p) => p.items).filter((g) => !seen.has(g.id) && !!seen.add(g.id))
  const state = toRegionState(games, all.length === 0, online)
  useTwitchStatus(t("status"))

  const needle = filter.trim().toLocaleLowerCase(intlLocale(locale))
  const filtered = needle ? all.filter((g) => g.name.toLocaleLowerCase(intlLocale(locale)).includes(needle)) : all
  const shown = byName ? [...filtered].sort((a, b) => a.name.localeCompare(b.name, intlLocale(locale))) : filtered

  const setSort = (name: boolean) => {
    const next = new URLSearchParams(params.toString())
    if (name) next.set("sort", "name")
    else next.delete("sort")
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  return (
    <div className="mx-auto w-full max-w-mtw-page box-border flex flex-col gap-9 px-mtw-gutter pb-16 pt-5">
      <div className="flex min-h-[52px] flex-wrap items-center gap-x-5 gap-y-2">
        <h1 className="m-0 flex-1 font-mtw-display text-mtw-h1 text-mtw-ink">{t("title")}</h1>
        <SearchField
          label={t("filterLabel")}
          placeholder={t("filterPlaceholder")}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          autoComplete="off"
          className="min-w-[180px] flex-[0_1_280px]"
        />
        <div role="group" aria-label={t("sortLabel")} className="flex">
          <Chip look="segmented" edge="first" pressed={!byName} onClick={() => setSort(false)}>
            {t("sortPopular")}
          </Chip>
          <Chip look="segmented" edge="last" pressed={byName} onClick={() => setSort(true)}>
            {t("sortName")}
          </Chip>
        </div>
      </div>

      <ServerCategories />

      <section className="flex flex-col gap-4">
        <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">{t("all")}</h2>
        {state.kind === "loading" && <TilesSkeleton label={ts("loadingCategories")} count={PAGE} />}
        {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
        {state.kind === "empty" && (
          <StatePanel
            kind="empty"
            title={t("emptyTitle")}
            body={t("emptyBody")}
            actions={
              <Button variant="outline" onClick={() => void games.refetch()}>
                {ts("retry")}
              </Button>
            }
          />
        )}
        {state.kind === "ready" && (
          <>
            {shown.length === 0 ? (
              <StatePanel
                kind="empty"
                title={t("noMatchTitle", { query: filter.trim() })}
                body={t("noMatchBody")}
                actions={
                  <Button variant="outline" onClick={() => setFilter("")}>
                    {t("clearFilter")}
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-x-4 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(min(120px,100%),1fr))]">
                {shown.map((g) => (
                  <CategoryTile key={g.id} game={g} />
                ))}
              </div>
            )}
            {games.isFetchNextPageError && (
              <p role="alert" className="m-0 self-center text-mtw-body text-mtw-live-text">
                {t("moreError")}
              </p>
            )}
            {games.hasNextPage && (
              <Button
                variant="outline"
                className="self-center"
                disabled={games.isFetchingNextPage}
                onClick={() => void games.fetchNextPage()}
              >
                {games.isFetchingNextPage ? t("loadingMore") : t("loadMore", { count: PAGE })}
              </Button>
            )}
          </>
        )}
      </section>
    </div>
  )
}
