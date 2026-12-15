"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { fmt } from "../../_utils/format"
import { useListings } from "../../_hooks/queries"
import { ListingWall, WpTimer, listingPrice } from "../ListingCard"
import { Button } from "../ui"

const SHELF_QUERY = { format: "auction", sort: "ending", page: 1, limit: 6 } as const

/**
 * «Termina pronto»: the auctions closing soonest, a row of mini cards above the grid.
 * It only renders when there is something to show (no empty shelf, no placeholder) and
 * the stylesheet hides it in the short in-game window (`wpq-short`).
 */
export function EndingShelf({
  onOpen,
  onAll,
}: {
  onOpen: (id: number) => void
  onAll: () => void
}) {
  const t = useTranslations("wigglypop")
  const { data } = useListings(SHELF_QUERY)
  const auctions = useMemo(
    () =>
      (data?.items ?? []).filter(
        (L) => L.format === "auction" && L.status === "activo" && L.endsAt && new Date(L.endsAt).getTime() > Date.now(),
      ),
    [data?.items],
  )
  if (auctions.length === 0) return null

  return (
    <section className="wp-shelf" aria-label={t("mercado.shelfTitle")}>
      <div className="wp-row wp-between">
        <h2 className="wp-hd" style={{ fontSize: 18 }}>
          {t("mercado.shelfTitle")}
        </h2>
        <Button variant="ghost" size="sm" onClick={onAll}>
          {t("mercado.shelfAll")}
        </Button>
      </div>
      <div className="wp-shelf-row">
        {auctions.map((L) => (
          <button key={L.id} type="button" className="wp-mini" onClick={() => onOpen(L.id)}>
            <ListingWall listing={L} className="wp-thumb" />
            <span className="wp-col wp-grow" style={{ gap: 1 }}>
              <b className="wp-trunc">{L.mons[0]?.name ?? L.title}</b>
              <span className="wp-price wp-num">
                <span className="wp-rub">₽</span>
                {fmt(listingPrice(L))}
              </span>
            </span>
            {L.endsAt && <WpTimer endsAt={L.endsAt} />}
          </button>
        ))}
      </div>
    </section>
  )
}
