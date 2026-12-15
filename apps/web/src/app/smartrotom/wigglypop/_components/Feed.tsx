"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpListing } from "../_types/market.types"
import { PAGE_SIZE, type MarketUrlState } from "../_hooks/useMarketUrl"
import { ListingCard } from "./ListingCard"
import { Button, Icon } from "./ui"

/**
 * The discovery grid and its four non-grid states. A thin renderer: the query lives in
 * `MercadoView` (it also needs the total for the bar), the filters in the URL.
 *
 *   loading  -> skeleton cards (`role=status`)
 *   error    -> alert with «Reintentar»; the offline banner is the shell's
 *   empty    -> «Nada con estos filtros» with «Quitar filtros», or the empty market
 *   grid     -> cards, then the pager
 */
export function Feed({
  state,
  listings,
  total,
  loading,
  error,
  filtered,
  openId,
  onOpen,
  onRetry,
  onClear,
  onSell,
  onPage,
}: {
  state: Pick<MarketUrlState, "page" | "vista">
  listings: WpListing[]
  total: number
  loading: boolean
  error: boolean
  /** Any filter or search is active: decides which empty state to show. */
  filtered: boolean
  openId: number | null
  onOpen: (id: number) => void
  onRetry: () => void
  onClear: () => void
  onSell: () => void
  onPage: (page: number) => void
}) {
  const t = useTranslations("wigglypop")
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  if (loading && listings.length === 0) {
    return (
      <div className="wp-grid" role="status" aria-busy="true" aria-label={t("mercado.loadingAria")}>
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="wp-card" style={{ animation: "none" }}>
            <div className="wp-sk" style={{ aspectRatio: "10 / 8", borderRadius: 0 }} />
            <div className="wp-cb">
              <div className="wp-sk" style={{ height: 16, width: "70%" }} />
              <div className="wp-sk" style={{ height: 12, width: "45%" }} />
              <div className="wp-sk" style={{ height: 20, width: "55%", marginTop: 8 }} />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (error && listings.length === 0) {
    return (
      <div className="wp-empty wp-bad" role="alert">
        <span className="wp-ring">
          <Icon name="alert" size={30} />
        </span>
        <h3>{t("mercado.errorTitle")}</h3>
        <p>{t("mercado.errorBody")}</p>
        <Button variant="accent" onClick={onRetry}>
          {t("mercado.retry")}
        </Button>
      </div>
    )
  }

  if (listings.length === 0) {
    return (
      <div className="wp-empty">
        <span className="wp-ring">
          <Icon name={filtered ? "search" : "store"} size={30} />
        </span>
        <h3>{filtered ? t("mercado.emptyFilteredTitle") : t("mercado.emptyAllTitle")}</h3>
        <p>{filtered ? t("mercado.emptyFilteredBody") : t("mercado.emptyAllBody")}</p>
        <div className="wp-row wp-wrap" style={{ justifyContent: "center" }}>
          {filtered ? (
            <Button variant="accent" onClick={onClear}>
              {t("mercado.emptyFilteredCta")}
            </Button>
          ) : (
            <Button variant="accent" onClick={onSell}>
              {t("mercado.emptyAllCta")}
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className={cn("wp-grid", state.vista === "list" && "wp-dense")} aria-busy={loading || undefined}>
        {listings.map((L) => (
          <ListingCard key={L.id} listing={L} open={openId === L.id} onOpen={() => onOpen(L.id)} />
        ))}
      </div>
      {pages > 1 && (
        <nav className="wp-pager" aria-label={t("mercado.pagerAria")}>
          <Button
            variant="neutral"
            size="sm"
            disabled={state.page <= 1}
            onClick={() => onPage(state.page - 1)}
          >
            <Icon name="chevL" size={14} />
            {t("mercado.pagerPrev")}
          </Button>
          <span role="status">{t("mercado.pagerPage", { page: state.page, pages })}</span>
          <Button
            variant="neutral"
            size="sm"
            disabled={state.page >= pages}
            onClick={() => onPage(state.page + 1)}
          >
            {t("mercado.pagerNext")}
            <Icon name="chevR" size={14} />
          </Button>
        </nav>
      )}
    </>
  )
}
