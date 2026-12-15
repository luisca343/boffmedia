"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useTranslations } from "next-intl"
import type { WpReview } from "../../_types/market.types"
import { MARKET_PATH, marketHref } from "../../_hooks/useMarketUrl"
import { fmt, timeAgo } from "../../_utils/format"
import { useListings, useSeller, useWpUuid } from "../../_hooks/queries"
import { ListingCard } from "../ListingCard"
import { SellerAva } from "../detail/ListingDetail"
import { AskSellerModal } from "../modals/AskSellerModal"
import { useLoginPrompt } from "../modals/LoginPromptModal"
import { Button, Icon } from "../ui"

function StarsRow({ value }: { value: number }) {
  return (
    <span className="wp-stars" role="img" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" size={13} filled={n <= Math.round(value)} className="wp-i" />
      ))}
    </span>
  )
}

/**
 * A seller's public stall: who they are, what the buyers think, what they sell now.
 * Every number is derived from real completed orders and real reviews (`GET sellers/:uuid`):
 * a brand-new seller shows «Vendedor nuevo» and no stars. The active listings are read from
 * the server filtered by seller (`sellerUuid`), never filtered out of someone else's page.
 * «Preguntar» writes to the seller through ChatApp. The API sends no join date, so none is shown.
 */
export function SellerProfile({ uuid }: { uuid: string }) {
  const t = useTranslations("wigglypop")
  const router = useRouter()
  const me = useWpUuid()
  const ask = useLoginPrompt((s) => s.ask)
  const [asking, setAsking] = useState(false)

  const { data, isLoading, isError } = useSeller(uuid)
  const listingsQ = useListings({ sellerUuid: uuid, limit: 100, sort: "recent" })

  const own = me === uuid
  const seller = data?.seller
  const reviews: WpReview[] = data?.reviews ?? []
  const listings = listingsQ.data?.items ?? []

  return (
    <div className="wp-mk-body">
      <div className="wp-row">
        <Link href={MARKET_PATH} className="wp-btn wp-ghost wp-sm">
          <Icon name="arrowL" size={15} />
          {t("nav.market")}
        </Link>
      </div>

      {isError ? (
        <div className="wp-empty wp-bad" role="alert">
          <span className="wp-ring">
            <Icon name="alert" size={30} />
          </span>
          <h3>{t("vendedor.notFoundTitle")}</h3>
          <p>{t("common.retryFallback")}</p>
        </div>
      ) : isLoading || !seller ? (
        <div className="wp-sk" style={{ height: 120, borderRadius: 20 }} aria-busy="true" />
      ) : (
        <>
          {own && (
            <div className="wp-note wp-info">
              <Icon name="eye" size={18} className="wp-i" />
              <span>
                <b>{t("vendedor.ownTitle")}</b> {t("vendedor.ownBody")}
              </span>
            </div>
          )}

          <div className="wp-panel wp-pad wp-row wp-wrap" style={{ gap: 16 }}>
            <SellerAva seller={seller} size="lg" />
            <div className="wp-col wp-grow" style={{ gap: 4, minWidth: 200 }}>
              <h1 className="wp-hd" style={{ fontSize: 26 }}>
                {seller.username}
              </h1>
              <div className="wp-row wp-wrap wp-muted" style={{ gap: "4px 14px", fontWeight: 600 }}>
                {seller.rating !== null ? (
                  <span className="wp-row" style={{ gap: 6 }}>
                    <StarsRow value={seller.rating} />
                    <span className="wp-num">{seller.rating.toFixed(1)}</span>
                    <span>· {t("vendedor.reviewsCount", { count: seller.reviews })}</span>
                  </span>
                ) : (
                  <span className="wp-chip">{t("vendedor.newSeller")}</span>
                )}
                <span>{t("detail.salesCount", { count: seller.sales })}</span>
              </div>
            </div>
            {!own && (
              <Button variant="neutral" onClick={() => (me ? setAsking(true) : ask())}>
                <Icon name="chat" size={16} />
                {t("ask.buttonChat")}
              </Button>
            )}
          </div>

          <h2 className="wp-hd" style={{ fontSize: 18 }}>
            {t("vendedor.activeListingsCount", { count: listings.length })}
          </h2>
          {listingsQ.isLoading ? (
            <div className="wp-sk" style={{ height: 180, borderRadius: 16 }} aria-busy="true" />
          ) : listingsQ.isError ? (
            <p className="wp-muted" role="alert">
              {t("mercado.errorTitle")}
            </p>
          ) : listings.length === 0 ? (
            <div className="wp-empty">
              <span className="wp-ring">
                <Icon name="tag" size={30} />
              </span>
              <h3>{t("vendedor.noActiveListings")}</h3>
              <Button variant="accent" onClick={() => router.push(MARKET_PATH)}>
                {t("common.exploreMarket")}
              </Button>
            </div>
          ) : (
            <div className="wp-grid">
              {listings.map((L) => (
                <ListingCard key={L.id} listing={L} onOpen={() => router.push(marketHref({ anuncio: L.id }))} />
              ))}
            </div>
          )}

          <section className="wp-panel wp-pad wp-sec">
            <h2>{t("vendedor.reviewsHeading")}</h2>
            {reviews.length === 0 ? (
              <p className="wp-muted">{t("vendedor.noReviewsBody")}</p>
            ) : (
              <div className="wp-col" style={{ gap: 0 }}>
                {reviews.map((r, i) => (
                  <div
                    key={r.id}
                    className="wp-col"
                    style={{
                      gap: 4,
                      padding: "12px 0",
                      borderTop: i === 0 ? undefined : "1px solid rgb(var(--wp-line))",
                    }}
                  >
                    <div className="wp-row wp-between">
                      <b>{r.reviewerName}</b>
                      <span className="wp-faint" style={{ fontSize: 12.5 }}>
                        {timeAgo(r.createdAt)}
                      </span>
                    </div>
                    <span className="wp-row" style={{ gap: 6 }}>
                      <StarsRow value={r.rating} />
                      <span className="wp-num wp-muted">{fmt(r.rating)}</span>
                    </span>
                    {r.body && <p>{r.body}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {asking && seller && <AskSellerModal other={seller} onClose={() => setAsking(false)} />}
    </div>
  )
}
