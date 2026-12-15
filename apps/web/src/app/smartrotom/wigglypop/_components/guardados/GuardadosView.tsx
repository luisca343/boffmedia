"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpListing } from "../../_types/market.types"
import { MARKET_PATH, marketHref } from "../../_hooks/useMarketUrl"
import { useSavedSearches, useWatchPending, useWatchlist, useWpUuid } from "../../_hooks/queries"
import { ListingCard, listingPrice } from "../ListingCard"
import { useLoginPrompt } from "../modals/LoginPromptModal"
import { Icon } from "../ui"
import { SavedSearches } from "./SavedSearches"

type SavedTab = "anuncios" | "busquedas"
type SavedSort = "recent" | "price-asc" | "price-desc" | "ending"

const SORTS: Array<[SavedSort, string]> = [
  ["recent", "feed.sortRecent"],
  ["price-asc", "feed.sortPriceAsc"],
  ["price-desc", "feed.sortPriceDesc"],
  ["ending", "feed.sortEnding"],
]

function sortSaved(items: WpListing[], sort: SavedSort): WpListing[] {
  const by = [...items]
  switch (sort) {
    case "price-asc":
      return by.sort((a, b) => listingPrice(a) - listingPrice(b))
    case "price-desc":
      return by.sort((a, b) => listingPrice(b) - listingPrice(a))
    case "ending": {
      // Soonest end first; listings with no clock (fixed, trade) after the auctions.
      const end = (l: WpListing) => (l.endsAt ? new Date(l.endsAt).getTime() : Number.POSITIVE_INFINITY)
      return by.sort((a, b) => end(a) - end(b))
    }
    default:
      return by.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }
}

/**
 * Guardados: the listings the player saved with the heart, in the market's own cards.
 * A saved listing that sold or was paused stays on the list, muted and tagged by the card,
 * so «where did it go» has an answer; the heart on a card removes it (optimistically: the
 * card leaves at once and comes back if the server refuses).
 */
export function GuardadosView() {
  const t = useTranslations("wigglypop")
  const router = useRouter()
  const uuid = useWpUuid()
  const ask = useLoginPrompt((s) => s.ask)
  const [sort, setSort] = useState<SavedSort>("recent")
  const [tab, setTab] = useState<SavedTab>("anuncios")

  const { data, isLoading, isError, refetch } = useWatchlist()
  const pending = useWatchPending((s) => s.pending)
  const searches = useSavedSearches()

  const items = useMemo(
    () => sortSaved((data ?? []).filter((l) => pending[l.id] !== false), sort),
    [data, pending, sort],
  )

  return (
    <div className="wp-mk-body">
      <div className="wp-pagehead">
        <h1>{t("guardados.title")}</h1>
        {uuid && (
          <div className="wp-seg" role="group" aria-label={t("lobusco.tabsAria")}>
            {(
              [
                ["anuncios", "lobusco.tabListings", (data ?? []).filter((l) => pending[l.id] !== false).length],
                ["busquedas", "lobusco.tabSearches", searches.data?.length ?? 0],
              ] as const
            ).map(([key, labelKey, n]) => (
              <button
                key={key}
                type="button"
                className={cn(tab === key && "wp-on")}
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
              >
                {t(labelKey)}
                <span className="wp-n">{n}</span>
              </button>
            ))}
          </div>
        )}
        {uuid && tab === "anuncios" && !isLoading && !isError && items.length > 0 && (
          <>
            <span className="wp-muted wp-nowrap" style={{ fontWeight: 600, flex: "1 0 auto" }} role="status">
              {t("guardados.count", { count: items.length })}
            </span>
            <select
              className="wp-sel"
              aria-label={t("feed.sortAriaLabel")}
              value={sort}
              onChange={(e) => setSort(e.target.value as SavedSort)}
            >
              {SORTS.map(([k, labelKey]) => (
                <option key={k} value={k}>
                  {t(labelKey)}
                </option>
              ))}
            </select>
          </>
        )}
      </div>

      {uuid && tab === "busquedas" ? (
        <SavedSearches />
      ) : !uuid ? (
        <div className="wp-empty">
          <span className="wp-ring">
            <Icon name="heart" size={30} />
          </span>
          <h3>{t("guardados.signedOutTitle")}</h3>
          <p>{t("guardados.signedOutBody")}</p>
          <button type="button" className="wp-btn wp-primary" onClick={ask}>
            {t("login.signIn")}
          </button>
        </div>
      ) : isLoading ? (
        <div className="wp-grid" aria-busy="true" aria-label={t("mercado.loadingAria")}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="wp-card" style={{ animation: "none" }}>
              <div className="wp-sk" style={{ aspectRatio: "10 / 8", borderRadius: 0 }} />
              <div className="wp-cb">
                <div className="wp-sk" style={{ height: 16, width: "70%" }} />
                <div className="wp-sk" style={{ height: 20, width: "55%", marginTop: 8 }} />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="wp-empty wp-bad" role="alert">
          <span className="wp-ring">
            <Icon name="alert" size={30} />
          </span>
          <h3>{t("guardados.errorTitle")}</h3>
          <p>{t("mercado.errorBody")}</p>
          <button type="button" className="wp-btn wp-primary" onClick={() => void refetch()}>
            {t("mercado.retry")}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="wp-empty">
          <span className="wp-ring">
            <Icon name="heart" size={30} />
          </span>
          <h3>{t("guardados.emptyTitle")}</h3>
          <p>{t("guardados.emptyBody")}</p>
          <button type="button" className="wp-btn wp-primary" onClick={() => router.push(MARKET_PATH)}>
            {t("common.exploreMarket")}
          </button>
        </div>
      ) : (
        <div className="wp-grid">
          {items.map((L) => (
            <div key={L.id} className={cn("wp-col", L.status !== "activo" && "opacity-60")} style={{ minWidth: 0 }}>
              <ListingCard listing={L} onOpen={() => router.push(marketHref({ anuncio: L.id }))} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
