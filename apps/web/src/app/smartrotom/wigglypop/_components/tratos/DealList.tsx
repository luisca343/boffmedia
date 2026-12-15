"use client"

import { useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpAnyDeal, WpDeal, WpDealFilter, WpDealGroup, WpTradeDeal } from "../../_types/market.types"
import { DEAL_GROUPS, hoursLeft, isOrderDeal, isTradeDeal, lotOfOrder, type WpDealGroups } from "../../_utils/deals"
import { fmt, timeAgo } from "../../_utils/format"
import { ListingWall } from "../ListingCard"
import { Button, Icon } from "../ui"
import type { WpListing } from "../../_types/market.types"

const FILTERS: WpDealFilter[] = ["todo", "compras", "ventas", "ofertas", "cambios", "pujas"]

type T = ReturnType<typeof useTranslations>

/** The first line of an order as a pseudo-listing, so the deal reuses the listing wall and name. */
function orderArt(deal: WpDeal): WpListing {
  const line = deal.order.lines[0]
  return {
    id: line?.listingId ?? 0,
    code: deal.order.code,
    kind: line?.kind ?? "mon",
    format: "fixed",
    status: "activo",
    title: line?.title ?? "",
    price: line?.unitPrice ?? 0,
    value: 0,
    rarity: "comun",
    seller: line?.seller ?? deal.order.buyer,
    escrow: true,
    views: 0,
    watchers: 0,
    createdAt: deal.createdAt,
    mons: line?.mons ?? [],
    items: line?.items ?? [],
  }
}

/** The thing a deal is about, as a listing for the wall. Offers and bids carry the joined listing (or an empty stand-in). */
export function dealArt(deal: WpAnyDeal): WpListing {
  if (isOrderDeal(deal)) return orderArt(deal)
  const l = deal.listing
  if (l) return l
  const trade = isTradeDeal(deal)
  const title = deal.kind === "puja" ? "" : trade ? deal.trade.listingTitle : deal.offer.listingTitle
  return {
    id: deal.kind === "puja" ? deal.bid.listingId : trade ? deal.trade.listingId : deal.offer.listingId,
    code: "",
    kind: "mon",
    format: deal.kind === "puja" ? "auction" : trade ? "trade" : "offer",
    status: "activo",
    title,
    price: deal.amount,
    value: 0,
    rarity: "comun",
    seller: { uuid: deal.counterpart.uuid, username: deal.counterpart.name, rating: null, reviews: 0, sales: 0 },
    escrow: true,
    views: 0,
    watchers: 0,
    createdAt: deal.createdAt,
    mons: [],
    items: [],
  }
}

/** «Nombre», «Nombre ×3» for items, «Nombre +2» when the order has several lines. */
export function dealTitle(deal: WpAnyDeal): string {
  if (isTradeDeal(deal)) {
    const l = deal.listing
    const listed = l?.mons[0]?.name ?? l?.title ?? deal.trade.listingTitle
    // What I give, then what I get: the owner gives the listed Pokémon, the proposer the offered one.
    return deal.kind === "cambio-in" ? `${listed} ⇄ ${deal.trade.offered.name}` : `${deal.trade.offered.name} ⇄ ${listed}`
  }
  if (!isOrderDeal(deal)) {
    const l = deal.listing
    const base = l?.mons[0]?.name ?? l?.items[0]?.name ?? l?.title ?? (deal.kind === "puja" ? "" : deal.offer.listingTitle)
    const qty = deal.kind !== "puja" && deal.offer.qty > 1 ? ` ×${deal.offer.qty}` : ""
    return `${base}${qty}`
  }
  const lines = deal.order.lines
  const first = lines[0]
  if (!first) return deal.order.code
  // A Lote reads by its own name, never by its first Pokémon.
  const base = first.kind === "bundle" ? first.title : (first.mons[0]?.name ?? first.items[0]?.name ?? first.title)
  const qty = first.kind === "item" && first.qty > 1 ? ` ×${first.qty}` : ""
  const more = lines.length > 1 ? ` +${lines.length - 1}` : ""
  return `${base}${qty}${more}`
}

function tradeNext(t: T, d: WpTradeDeal): string {
  const who = d.counterpart.name
  const mon = d.trade.offered.name
  switch (d.state) {
    case "pendiente":
      return d.kind === "cambio-in" ? t("deals.next.tradeInPending", { who, mon }) : t("deals.next.tradeOutPending", { who })
    case "acordado":
      if (!d.mine.delivered) return t("deals.next.tradeDeliver", { who })
      if (d.theirs.delivered && !d.mine.confirmed) return t("deals.next.tradeConfirm", { who })
      return t("deals.next.tradeWaiting", { who })
    case "revision":
      return t("deals.next.tradeRevision")
    case "completado":
      return t("deals.next.tradeDone")
    case "rechazada":
      return t("deals.next.tradeRejected")
    default:
      return t("deals.next.tradeCancelled")
  }
}

/** The one line under a deal's title: what happens next, from the viewer's side. */
export function dealNext(t: T, d: WpAnyDeal): string {
  const who = d.counterpart.name
  const amount = fmt(d.amount)
  if ("bid" in d) {
    switch (d.state) {
      case "superada":
        return t("deals.next.bidOutbid", { amount: fmt(d.bid.currentBid) })
      case "ganando":
        return t("deals.next.bidWinning", { amount })
      case "ganada":
        return t("deals.next.bidWon")
      default:
        return t("deals.next.bidLost")
    }
  }
  if ("trade" in d) return tradeNext(t, d)
  if ("offer" in d) {
    const inbound = d.kind === "oferta-in"
    const h = hoursLeft(d.offer.expiresAt)
    const expires = h === null ? "" : ` · ${t("deals.expiresShort", { h })}`
    switch (d.state) {
      case "pendiente":
        return inbound ? t("deals.next.offerInPending", { who, amount }) : t("deals.next.offerOutPending") + expires
      case "contra":
        return inbound ? t("deals.next.offerInCounter", { amount }) : t("deals.next.offerOutCounter", { who, amount })
      case "aceptada":
        return t("deals.next.offerAccepted")
      case "rechazada":
        return t("deals.next.offerRejected")
      case "retirada":
        return t("deals.next.offerWithdrawn")
      default:
        return t("deals.next.offerExpired")
    }
  }
  if (d.state === "revision") return t("deals.next.revision")
  if (d.side === "admin") return t("deals.next.admin", { state: t(`deals.chip.${d.chipKey}`) })
  if (d.side === "buyer") {
    if (d.state === "escrow") return t("deals.next.buyerEscrow", { who })
    if (d.state === "transferido") return t("deals.next.buyerTransferred")
    return d.state === "completado" ? t("deals.next.buyerDone") : t("deals.next.buyerCancelled", { amount })
  }
  if (d.state === "escrow") return t("deals.next.sellerEscrow", { who })
  if (d.state === "transferido") return t("deals.next.sellerTransferred", { who })
  return d.state === "completado" ? t("deals.next.sellerDone", { amount }) : t("deals.next.sellerCancelled")
}

/** The list pane: filter chips, then Te toca / En espera / Terminados with their counts. */
export function DealList({
  grouped,
  filter,
  onFilter,
  openRef,
  onPick,
  failed = [],
  retrying = false,
  onRetry,
}: {
  grouped: WpDealGroups
  filter: WpDealFilter
  onFilter: (f: WpDealFilter) => void
  openRef: string | null
  onPick: (ref: string) => void
  /** The deal lists that failed to load: the list is partial and says so above the groups. */
  failed?: ReadonlyArray<"offers" | "bids" | "trades">
  retrying?: boolean
  onRetry?: () => void
}) {
  const t = useTranslations("wigglypop")
  const locale = useLocale()
  const missing = new Intl.ListFormat(locale, { type: "conjunction" }).format(failed.map((f) => t(`deals.partial.${f}`)))
  const visible = grouped.groups.some((g) => g.deals.length > 0)
  return (
    <div className="wp-tr-list">
      <div className="wp-tr-head">
        <h1>{t("deals.title")}</h1>
        <div className="wp-row wp-wrap" style={{ gap: 6 }} role="group" aria-label={t("deals.filterAria")}>
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={cn("wp-fchip", filter === f && "wp-on")}
              aria-pressed={filter === f}
              onClick={() => onFilter(f)}
            >
              {t(`deals.filter.${f}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="wp-tr-scroll">
        {failed.length > 0 && (
          <div className="wp-note wp-bad" role="alert" style={{ margin: "0 0 10px" }}>
            <Icon name="alert" size={18} className="wp-i" />
            <div className="wp-col" style={{ gap: 8 }}>
              <span>
                <b>{t("deals.partial.title", { missing })}</b> {t("deals.partial.body")}
              </span>
              {onRetry && (
                <Button variant="neutral" size="sm" loading={retrying} onClick={onRetry} className="self-start">
                  {t("mercado.retry")}
                </Button>
              )}
            </div>
          </div>
        )}
        {DEAL_GROUPS.map((id: WpDealGroup) => {
          const g = grouped.groups.find((x) => x.id === id)
          if (!g || g.deals.length === 0) return null
          return (
            <div key={id}>
              <div className={cn("wp-tr-grp", id === "te-toca" && "wp-me")}>
                <span>{t(`deals.group.${id}`)}</span>
                <span className={id === "te-toca" ? "wp-nbadge" : "wp-faint"}>{g.deals.length}</span>
              </div>
              {g.deals.map((d) => (
                <button
                  key={d.ref}
                  type="button"
                  className={cn("wp-trow", d.turn === "me" && "wp-me", openRef === d.ref && "wp-on")}
                  aria-current={openRef === d.ref ? "true" : undefined}
                  onClick={() => onPick(d.ref)}
                >
                  <ListingWall listing={dealArt(d)} className="wp-thumb" />
                  <span className="wp-col wp-grow" style={{ gap: 1 }}>
                    <span className="wp-t1 wp-trunc">
                      {t(`deals.kind.${d.kind}`)} · {dealTitle(d)}
                      {isOrderDeal(d) && lotOfOrder(d.order) && (
                        <span className="wp-chip wp-ink" style={{ marginLeft: 6 }}>
                          {t("deals.lotChip", { count: lotOfOrder(d.order)?.count ?? 0 })}
                        </span>
                      )}
                    </span>
                    <span className="wp-t2 wp-trunc">{dealNext(t, d)}</span>
                  </span>
                  <span className="wp-side">
                    {isTradeDeal(d) ? <b className="wp-num">{t("deals.noMoney")}</b> : <b className="wp-num">₽{fmt(d.amount)}</b>}
                    {timeAgo(d.createdAt)}
                  </span>
                </button>
              ))}
            </div>
          )
        })}
        {!visible && (
          <div className="wp-empty" style={{ minHeight: 200 }}>
            <h3>{t("deals.noneFilterTitle")}</h3>
            <p>{t("deals.noneFilterBody")}</p>
          </div>
        )}
      </div>
    </div>
  )
}
