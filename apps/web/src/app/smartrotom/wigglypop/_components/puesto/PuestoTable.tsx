"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import type { WpListing, WpPuestoRow, WpPuestoTab } from "../../_types/market.types"
import { FORMAT_LABEL_KEY, countdown, fmt } from "../../_utils/format"
import { MARKET_PATH, marketHref } from "../../_hooks/useMarketUrl"
import { ListingWall } from "../ListingCard"
import { Icon } from "../ui"

const CHIP: Record<WpListing["status"], string> = {
  activo: "wp-chip wp-ok",
  pausado: "wp-chip",
  reservado: "wp-chip wp-acc",
  vendido: "wp-chip",
  cancelado: "wp-chip wp-bad",
}

export interface RowActions {
  onEdit: (listing: WpListing) => void
  onPause: (listing: WpListing) => void
  onResume: (listing: WpListing) => void
  onCancel: (listing: WpListing) => void
  /** The listing whose PATCH/DELETE is in flight: its buttons are disabled. */
  busyId: number | null
}

/** The price a row shows: what it sold for, else the live price (an auction's best bid). */
function rowPrice(r: WpPuestoRow): number | null {
  const L = r.listing
  if (r.soldPrice !== null) return r.soldPrice
  if (L.format === "trade") return null
  return L.format === "auction" ? (L.currentBid ?? L.price) : L.price
}

function IconAct({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: "pencil" | "play" | "clock" | "trash"
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button type="button" className="wp-ibtn wp-sm" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      <Icon name={icon} size={16} />
    </button>
  )
}

/**
 * The seller's table. What a row may do follows the server's rules (D13): `activo` and
 * `pausado` can be repriced (not a trade, not an auction that has bids), paused or resumed
 * (an auction with bids cannot be paused) and cancelled; `reservado` has a buyer, so the
 * only door is the deal; `vendido` is history. The server still has the last word.
 */
export function PuestoTable({
  rows,
  tab,
  actions,
}: {
  rows: WpPuestoRow[]
  tab: WpPuestoTab
  actions: RowActions
}) {
  const t = useTranslations("wigglypop")
  const sold = tab === "vendido"

  return (
    <div className="wp-tbl" role="table" aria-label={t("puesto.listings")}>
      <div className="wp-trw wp-th" role="row">
        <span role="columnheader">{t("puesto.col.listing")}</span>
        <span className="wp-c-mid" role="columnheader">{t("puesto.col.format")}</span>
        <span className="wp-c-mid" role="columnheader">{t("puesto.col.state")}</span>
        <span className="wp-c-opt wp-c-mid" role="columnheader">{t("puesto.col.views")}</span>
        <span className="wp-c-opt wp-c-mid" role="columnheader">{t("puesto.col.saves")}</span>
        <span role="columnheader">{sold ? t("puesto.col.sold") : t("puesto.col.price")}</span>
        <span role="columnheader" aria-hidden="true" />
      </div>
      {rows.map((r) => {
        const L = r.listing
        const mon = L.mons[0]
        const item = L.items[0]
        const price = rowPrice(r)
        const hasBids = L.format === "auction" && (L.bids ?? 0) > 0
        const live = L.status === "activo" || L.status === "pausado"
        const busy = actions.busyId === L.id
        const note =
          L.status === "vendido" && r.soldAt
            ? t("puesto.soldOn", { date: new Date(r.soldAt).toLocaleDateString() })
            : L.format === "auction"
              ? [
                  t("puesto.bids", { count: L.bids ?? 0 }),
                  L.endsAt ? t("puesto.ends", { time: countdown(L.endsAt, t("status.auctionEnded")).text }) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : L.format === "offer" && (L.offers ?? 0) > 0
                ? t("puesto.offers", { count: L.offers ?? 0 })
                : L.format === "trade"
                  ? L.wants && L.wants.length > 0
                    ? t("puesto.wants", { wants: L.wants.join(", ") })
                    : t("puesto.openToAny")
                  : ""
        return (
          <div className="wp-trw" key={L.id} role="row">
            <div className="wp-row" role="cell" style={{ minWidth: 0, gap: 11 }}>
              <ListingWall listing={L} className="wp-thumb" />
              <div className="wp-col wp-grow" style={{ gap: 0 }}>
                <Link href={marketHref({ anuncio: L.id })} className="wp-trunc" style={{ fontWeight: 800 }}>
                  {L.title}
                </Link>
                <span className="wp-muted wp-trunc" style={{ fontSize: 12.5 }}>
                  {mon
                    ? t("common.levelIvPercent", { level: mon.level, pct: mon.ivPct })
                    : item
                      ? `${item.category} · ${t("puesto.item", { qty: item.qty })}`
                      : ""}
                </span>
                {note && (
                  <span className="wp-trunc" style={{ fontSize: 12.5, color: "rgb(var(--wp-accent-ink))", fontWeight: 700 }}>
                    {note}
                  </span>
                )}
                {/* The state column is hidden at phone width: the chip comes under the title instead. */}
                <span className={`wp-c-narrow ${CHIP[L.status]}`}>{t(`status.listing.${L.status}`)}</span>
              </div>
            </div>
            <span className="wp-c-mid" role="cell">{t(FORMAT_LABEL_KEY[L.format])}</span>
            <span className="wp-c-mid" role="cell">
              <span className={CHIP[L.status]}>{t(`status.listing.${L.status}`)}</span>
            </span>
            <span className="wp-c-opt wp-c-mid wp-muted wp-num" role="cell">{fmt(r.views)}</span>
            <span className="wp-c-opt wp-c-mid wp-muted wp-num" role="cell">{fmt(r.saves)}</span>
            <span role="cell">
              {price !== null && (
                <span className="wp-price">
                  <span className="wp-rub">₽</span>
                  {fmt(price)}
                </span>
              )}
            </span>
            <div className="wp-acts" role="cell">
              {live && L.format !== "trade" && !hasBids && (
                <IconAct icon="pencil" label={t("puesto.act.edit", { name: L.title })} disabled={busy} onClick={() => actions.onEdit(L)} />
              )}
              {L.status === "pausado" ? (
                <IconAct icon="play" label={t("puesto.act.resume", { name: L.title })} disabled={busy} onClick={() => actions.onResume(L)} />
              ) : L.status === "activo" && !hasBids ? (
                <IconAct icon="clock" label={t("puesto.act.pause", { name: L.title })} disabled={busy} onClick={() => actions.onPause(L)} />
              ) : null}
              {live && <IconAct icon="trash" label={t("puesto.act.cancel", { name: L.title })} disabled={busy} onClick={() => actions.onCancel(L)} />}
              {L.status === "reservado" && (
                <Link
                  href={`${MARKET_PATH}/tratos`}
                  className="wp-ibtn wp-sm"
                  aria-label={t("puesto.act.deal")}
                  title={t("puesto.act.deal")}
                >
                  <Icon name="inbox" size={16} />
                </Link>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
