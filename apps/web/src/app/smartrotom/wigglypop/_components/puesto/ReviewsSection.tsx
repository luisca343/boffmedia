"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import type { WpReview } from "../../_types/market.types"
import { timeAgo } from "../../_utils/format"
import { useSeller } from "../../_hooks/queries"
import { MARKET_PATH } from "../../_hooks/useMarketUrl"
import { Stars } from "../ui"

/**
 * Reviews received, from the public seller endpoint (rating and count are derived from real
 * orders there, never seeded). Each one links to the deal it came from.
 */
export function ReviewsSection({ uuid }: { uuid: string }) {
  const t = useTranslations("wigglypop")
  const { data, isLoading } = useSeller(uuid)
  const reviews: WpReview[] = data?.reviews ?? []
  const rating = data?.seller.rating ?? null
  const count = data?.seller.reviews ?? reviews.length

  return (
    <section className="wp-panel wp-pad wp-sec" aria-label={t("puesto.reviews.title")}>
      <div className="wp-row wp-between wp-wrap" style={{ gap: 6 }}>
        <h2>{t("puesto.reviews.title")}</h2>
        {rating !== null && (
          <span className="wp-row" style={{ gap: 6 }}>
            <Stars value={rating} size={14} />
            <b>{t("puesto.reviews.average", { rating: rating.toFixed(1) })}</b>
            <span className="wp-faint" style={{ fontSize: 12.5 }}>
              {t("puesto.reviews.count", { count })}
            </span>
          </span>
        )}
      </div>
      {isLoading ? (
        <div className="wp-col" style={{ gap: 10 }} role="status" aria-busy="true">
          <span className="wp-sk" style={{ height: 52 }} />
          <span className="wp-sk" style={{ height: 52 }} />
        </div>
      ) : reviews.length === 0 ? (
        <p className="wp-muted">{t("puesto.reviews.empty")}</p>
      ) : (
        <div className="wp-col" style={{ gap: 0 }}>
          {reviews.map((r, i) => (
            <div key={r.id} className={i === 0 ? "wp-review wp-first" : "wp-review"}>
              <div className="wp-row wp-between">
                <b>{r.reviewerName}</b>
                <span className="wp-faint" style={{ fontSize: 12.5 }}>
                  {timeAgo(r.createdAt)}
                </span>
              </div>
              <span className="wp-row" style={{ gap: 6 }}>
                <Stars value={r.rating} size={13} />
                <span className="wp-faint" style={{ fontSize: 12.5 }}>
                  {t("puesto.reviews.stars", { count: r.rating })}
                </span>
              </span>
              {r.body && <p>{r.body}</p>}
              <Link href={`${MARKET_PATH}/tratos?trato=${r.orderId}`} className="wp-faint" style={{ fontSize: 12.5 }}>
                {t("puesto.reviews.order", { id: `#${r.orderId}` })}
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
