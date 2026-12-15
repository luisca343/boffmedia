"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { PRICE_CAP } from "../../_stores/filterStore"
import { MARKET_PATH, useMarketUrl, type MarketFilters, type WpKindTab, type WpSort } from "../../_hooks/useMarketUrl"
import { fmt } from "../../_utils/format"
import { useListings, useWpUuid } from "../../_hooks/queries"
import { useTypeName } from "../../_hooks/useTypeName"
import { Feed } from "../Feed"
import { FilterRail } from "../FilterRail"
import { ListingDetail } from "../detail/ListingDetail"
import { useLoginPrompt } from "../modals/LoginPromptModal"
import { SaveSearchModal } from "../modals/SaveSearchModal"
import { Icon } from "../ui"
import { EndingShelf } from "./EndingShelf"

const KINDS: Array<{ key: WpKindTab; labelKey: string }> = [
  { key: "todo", labelKey: "mercado.kindAll" },
  { key: "pokemon", labelKey: "mercado.kindMon" },
  { key: "objeto", labelKey: "mercado.kindItem" },
  { key: "lote", labelKey: "mercado.kindLot" },
]

const SORTS: Array<[WpSort, string]> = [
  ["relevance", "feed.sortRelevance"],
  ["price-asc", "feed.sortPriceAsc"],
  ["price-desc", "feed.sortPriceDesc"],
  ["iv", "feed.sortIv"],
  ["recent", "feed.sortRecent"],
  ["ending", "feed.sortEnding"],
]

/**
 * The market screen: rail, bar, grid and the listing panel, wired to the URL
 * (`useMarketUrl`). It owns the one `useListings` call so the bar's count and the grid
 * read the same page; the rail, the feed and the panel are props-in, events-out.
 *
 * Narrow widths (CSS, `wpq-*`): the rail hides when the pane is open at ≤1320, becomes a
 * drawer behind «Filtros» at ≤1179, and the pane covers the grid; at ≤699 the grid is two
 * columns and the buy button sticks to the bottom.
 */
export function MercadoView() {
  const t = useTranslations("wigglypop")
  const router = useRouter()
  const uuid = useWpUuid()
  const ask = useLoginPrompt((s) => s.ask)
  const { state, query, activeCount, setFilters, clearFilters, openListing, closeListing } = useMarketUrl()
  const [fopen, setFopen] = useState(false)
  const [saving, setSaving] = useState(false)

  const list = useListings(query)
  const multiFormat = state.formats.length > 1
  const listings = useMemo(() => {
    const items = list.data?.items ?? []
    // The API takes one format; with several ticked the page is narrowed here.
    return multiFormat ? items.filter((L) => state.formats.includes(L.format)) : items
  }, [list.data?.items, multiFormat, state.formats])
  const total = multiFormat ? listings.length : (list.data?.total ?? 0)
  // The bar's count says only what is known: nothing while loading or after a failed read, and
  // nothing with several formats ticked (the API takes one, so the page is narrowed here and
  // its length is not the market's).
  const knownTotal = list.isLoading || list.isError || multiFormat ? null : total

  const closePane = () => (fopen ? setFopen(false) : closeListing())

  useEffect(() => {
    if (!fopen || state.anuncio !== null) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFopen(false)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [fopen, state.anuncio])

  const typeName = useTypeName()
  const chips = useMemo(() => buildChips(state, t, setFilters, typeName), [state, t, setFilters, typeName])

  return (
    <div className={cn("wp-mk", state.anuncio !== null && "wp-has-pane", fopen && "wp-fopen")}>
      <FilterRail
        state={state}
        setFilters={setFilters}
        clearFilters={clearFilters}
        total={knownTotal}
        onClose={() => setFopen(false)}
      />

      <div className="wp-mk-body">
        <h1 className="sr-only">{t("nav.market")}</h1>
        {state.tipo === "todo" && activeCount === 0 && state.page === 1 && (
          <EndingShelf
            onOpen={openListing}
            onAll={() => setFilters({ formats: ["auction"], sort: "ending" })}
          />
        )}

        <div className="wp-mk-bar">
          <div className="wp-seg" role="group" aria-label={t("mercado.kindAria")}>
            {KINDS.map((k) => (
              <button
                key={k.key}
                type="button"
                className={cn(state.tipo === k.key && "wp-on")}
                aria-pressed={state.tipo === k.key}
                onClick={() => setFilters({ tipo: k.key })}
              >
                {t(k.labelKey)}
              </button>
            ))}
          </div>
          <button type="button" className="wp-btn wp-sm wp-filters-btn" onClick={() => setFopen(true)}>
            <Icon name="filter" size={15} />
            {t("mercado.filters")}
            {activeCount > 0 && <span className="wp-nbadge">{activeCount}</span>}
          </button>
          <span className="wp-muted wp-nowrap" style={{ fontWeight: 600, flex: "1 0 auto" }} role="status">
            {knownTotal === null ? null : t("mercado.resultCount", { count: knownTotal })}
          </span>
          <select
            className="wp-sel"
            aria-label={t("feed.sortAriaLabel")}
            value={state.sort}
            onChange={(e) => setFilters({ sort: e.target.value as WpSort })}
          >
            {SORTS.map(([k, labelKey]) => (
              <option key={k} value={k}>
                {t(labelKey)}
              </option>
            ))}
          </select>
          <div className="wp-row" style={{ gap: 2 }} role="group" aria-label={t("mercado.viewAria")}>
            <button
              type="button"
              className={cn("wp-ibtn wp-sm", state.vista === "grid" && "wp-on")}
              aria-label={t("feed.densityGrid")}
              aria-pressed={state.vista === "grid"}
              onClick={() => setFilters({ vista: "grid" })}
            >
              <Icon name="grid" size={18} />
            </button>
            <button
              type="button"
              className={cn("wp-ibtn wp-sm", state.vista === "list" && "wp-on")}
              aria-label={t("feed.densityList")}
              aria-pressed={state.vista === "list"}
              onClick={() => setFilters({ vista: "list" })}
            >
              <Icon name="list" size={18} />
            </button>
          </div>
        </div>

        {chips.length > 0 && (
          <div className="wp-row wp-wrap" style={{ gap: 6 }}>
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                className="wp-chip wp-acc"
                aria-label={t("mercado.removeFilter", { label: c.label })}
                onClick={c.remove}
              >
                {c.label}
                <Icon name="x" size={13} />
              </button>
            ))}
            <button type="button" className="wp-btn wp-ghost wp-sm" onClick={clearFilters}>
              {t("mercado.clearAll")}
            </button>
            <button type="button" className="wp-btn wp-soft wp-sm" onClick={() => (uuid ? setSaving(true) : ask())}>
              <Icon name="bookmark" size={15} />
              {t("mercado.saveSearch")}
            </button>
          </div>
        )}

        <Feed
          state={state}
          listings={listings}
          total={total}
          loading={list.isLoading || list.isFetching}
          error={list.isError}
          filtered={activeCount > 0}
          openId={state.anuncio}
          onOpen={openListing}
          onRetry={() => void list.refetch()}
          onClear={clearFilters}
          onSell={() => (uuid ? router.push(`${MARKET_PATH}/vender`) : ask())}
          onPage={(page) => setFilters({ page })}
        />
      </div>

      {saving && <SaveSearchModal filters={state} onClose={() => setSaving(false)} />}

      {state.anuncio !== null && <ListingDetail key={state.anuncio} id={state.anuncio} onClose={closePane} />}
    </div>
  )
}

function buildChips(
  state: MarketFilters,
  t: (key: string, values?: Record<string, string | number>) => string,
  setFilters: (patch: Partial<MarketFilters>) => void,
  typeName: (type: string) => string,
): Array<{ key: string; label: string; remove: () => void }> {
  const chips: Array<{ key: string; label: string; remove: () => void }> = []
  if (state.q.trim()) chips.push({ key: "q", label: `«${state.q.trim()}»`, remove: () => setFilters({ q: "" }) })
  for (const f of state.formats)
    chips.push({ key: `f-${f}`, label: t(`status.format.${f}.label`), remove: () => setFilters({ formats: state.formats.filter((x) => x !== f) }) })
  for (const r of state.rarities)
    chips.push({ key: `r-${r}`, label: t(`status.rarity.${r}`), remove: () => setFilters({ rarities: state.rarities.filter((x) => x !== r) }) })
  for (const ty of state.types)
    chips.push({
      key: `t-${ty}`,
      label: t("mercado.chipType", { type: typeName(ty) }),
      remove: () => setFilters({ types: state.types.filter((x) => x !== ty) }),
    })
  if (state.shiny) chips.push({ key: "shiny", label: t("filters.shinyOnly"), remove: () => setFilters({ shiny: false }) })
  if (state.legendary) chips.push({ key: "legendary", label: t("filters.legendaryOnly"), remove: () => setFilters({ legendary: false }) })
  if (state.perfect) chips.push({ key: "perfect", label: t("filters.perfectIv"), remove: () => setFilters({ perfect: false }) })
  if (state.min && state.min > 0)
    chips.push({ key: "min", label: t("mercado.chipFrom", { amount: fmt(state.min) }), remove: () => setFilters({ min: null }) })
  if (state.max !== null && state.max < PRICE_CAP)
    chips.push({ key: "max", label: t("rail.upTo", { amount: fmt(state.max) }), remove: () => setFilters({ max: null }) })
  return chips
}
