"use client"

import { useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpListing } from "../../_types/market.types"
import { fmt, pct } from "../../_utils/format"
import { goodPrice, protection } from "../../_utils/pricing"
import { useMarketUrl } from "../../_hooks/useMarketUrl"
import { CESTA_MAX, useCartStore } from "../../_stores/cartStore"
import { Button, Icon, toast } from "../ui"
import { WpTimer } from "../ListingCard"

export interface PurchaseActions {
  onBuy: () => void
  onOffer: () => void
  onBid: () => void
  onTrade: () => void
}

/** The amount the primary button commits to: an auction's next bid, else the unit/ask price. */
function primaryLabelKey(L: WpListing): "bid" | "trade" | "buy" {
  return L.format === "auction" ? "bid" : L.format === "trade" ? "trade" : "buy"
}

/**
 * The buybox. The one panel that changes with the sale format, because each asks for a
 * different commitment: pay now (fixed, with offers on «Mejor oferta»), bid, or propose a
 * Pokémon back. It states what is charged (the server's protection rate) before the
 * click, and offers no button the listing cannot take (`canAct` false: own, paused, sold,
 * ended or offline).
 *
 * Auction, offer and trade keep their existing dialogs (BidModal, OfferModal, TradeModal):
 * only «Comprar» goes through the new pay dialog in this slice.
 */
export function PurchasePanel({
  listing: L,
  feeRate,
  goodPct,
  canAct,
  youTop,
  actions,
}: {
  listing: WpListing
  feeRate: number | null
  goodPct: number | null
  canAct: boolean
  youTop: boolean
  actions: PurchaseActions
}) {
  const t = useTranslations("wigglypop")
  const locale = useLocale()
  const isItem = L.kind === "item"
  const unit = isItem ? (L.items[0]?.unitPrice ?? L.price) : L.price
  const { setCesta } = useMarketUrl()
  const addToCesta = useCartStore((s) => s.add)
  const cartLen = useCartStore((s) => s.lines.length)
  const inCesta = useCartStore((s) => s.lines.some((l) => l.key === String(L.id)))
  const onCesta = () => {
    if (inCesta) return setCesta(true)
    if (cartLen >= CESTA_MAX) return toast(t("cesta.full", { max: CESTA_MAX }), "error")
    addToCesta(L)
    toast(t("cesta.added"), "success")
  }
  const verdict = !isItem && goodPct !== null ? goodPrice(L.price, L.value, goodPct) : null
  const nextBid = (L.currentBid ?? L.price) + (L.bids ? (L.minIncrement ?? 50) : 0)
  const feePct = feeRate === null ? null : pct(feeRate, locale)
  const protectionLine =
    feeRate === null || feePct === null ? null : (
      <span className="wp-faint" style={{ fontSize: 12.5 }}>
        {t("purchase.protectionLine", { fee: fmt(protection(unit, feeRate)), pct: feePct })}
      </span>
    )

  return (
    <div className="wp-buybox">
      {L.format === "auction" ? (
        <>
          <div className="wp-row wp-between wp-wrap" style={{ gap: 8 }}>
            <div className="wp-col" style={{ gap: 0 }}>
              <span className="wp-kick">{L.bids ? t("purchase.currentBidLabel") : t("common.initialBid")}</span>
              <span className="wp-price wp-lg wp-num">
                <span className="wp-rub">₽</span>
                {fmt(L.currentBid ?? L.price)}
              </span>
            </div>
            <div className="wp-col" style={{ gap: 2, alignItems: "flex-end" }}>
              {L.endsAt && <WpTimer endsAt={L.endsAt} />}
              <span className="wp-faint" style={{ fontSize: 12.5, fontWeight: 600 }}>
                {L.bids ? t("common.bidsCount", { count: L.bids }) : t("purchase.noBids")}
              </span>
            </div>
          </div>
          {youTop && (
            <div className="wp-verdict wp-ok">
              <Icon name="check" size={14} />
              {t("purchase.youLead")}
            </div>
          )}
          {canAct && (
            <>
              <div className="wp-acts">
                <Button variant="accent" size="lg" onClick={actions.onBid}>
                  <Icon name="gavel" size={17} />
                  {t("purchase.bidButton", { amount: fmt(nextBid) })}
                </Button>
                {L.buyNow ? (
                  <Button variant="neutral" size="lg" onClick={actions.onBuy}>
                    {t("purchase.buyNowButton", { amount: fmt(L.buyNow) })}
                  </Button>
                ) : null}
              </div>
              <span className="wp-faint" style={{ fontSize: 12.5 }}>
                {t("purchase.minIncrementNote", { step: fmt(L.minIncrement ?? 50) })}
              </span>
            </>
          )}
        </>
      ) : L.format === "trade" ? (
        <>
          <span className="wp-kick">{t("purchase.tradeSeeksLabel")}</span>
          {(L.wants ?? []).length === 0 && <b>{t("purchase.openToAny")}</b>}
          <div className="wp-wantrow">
            {(L.wants ?? []).map((w) => (
              <span key={w} className="wp-chip wp-line">
                {w}
              </span>
            ))}
            {L.tradePlus && <span className="wp-chip wp-line">{t("purchase.acceptsMoney")}</span>}
          </div>
          {canAct && (
            <div className="wp-acts">
              <Button variant="accent" size="lg" onClick={actions.onTrade}>
                <Icon name="swap" size={17} />
                {t("common.proposeTrade")}
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="wp-row wp-wrap" style={{ gap: "6px 12px", alignItems: "baseline" }}>
            <span className="wp-price wp-lg wp-num">
              <span className="wp-rub">₽</span>
              {fmt(unit)}
            </span>
            {isItem && (
              <span className="wp-muted" style={{ fontWeight: 600 }}>
                {t("card.perUnit")}
              </span>
            )}
            {verdict &&
              (verdict.pct <= -3 ? (
                <span className="wp-chip wp-ok">{t("purchase.belowValuationPct", { pct: Math.abs(verdict.pct) })}</span>
              ) : verdict.pct >= 3 ? (
                <span className="wp-chip wp-warn">{t("purchase.aboveValuationPct", { pct: verdict.pct })}</span>
              ) : (
                <span className="wp-chip">{t("detail.fairPrice")}</span>
              ))}
          </div>
          {L.format === "offer" && (
            <span className="wp-muted" style={{ fontWeight: 600 }}>
              {t("purchase.acceptsOffers")} ·{" "}
              {/* Count only: offers are private, the seller weighs them in Tratos. */}
              {L.offers ? t("purchase.offersCount", { count: L.offers }) : t("purchase.noOffers")}
            </span>
          )}
          {isItem && L.value > 0 && (
            <span className="wp-muted" style={{ fontSize: 13 }}>
              {t("purchase.refPrice", { amount: fmt(L.value) })}
            </span>
          )}
          {canAct && (
            <>
              <div className="wp-acts">
                <Button variant="accent" size="lg" onClick={actions.onBuy}>
                  {isItem ? t("purchase.buyItem") : t("purchase.buyNowCta")}
                </Button>
                {L.format === "fixed" && (
                  <Button variant="neutral" size="lg" onClick={onCesta}>
                    <Icon name="basket" size={17} />
                    {inCesta ? t("cesta.inCesta") : t("cesta.add")}
                  </Button>
                )}
                {L.format === "offer" && (
                  <Button variant="neutral" size="lg" onClick={actions.onOffer}>
                    {t("purchase.offerCta")}
                  </Button>
                )}
              </div>
              {protectionLine}
            </>
          )}
        </>
      )}

      <div className="wp-trust">
        {isItem ? (
          <span className="wp-warn">
            <Icon name="info" size={14} className="wp-i" />
            {t("trust.itemDeclared")}
          </span>
        ) : (
          <span>
            <Icon name="shieldCheck" size={14} className="wp-i" />
            {t("trust.ownerVerified")}
          </span>
        )}
        <span>
          <Icon name="lock" size={14} className="wp-i" />
          {t("purchase.escrowShort")}
        </span>
        <span>
          <Icon name="handshake" size={14} className="wp-i" />
          {t("purchase.deliveryInGame")}
        </span>
      </div>
    </div>
  )
}

/** The phone's sticky buy bar (`wp-pane-cta`, shown by the stylesheet at `wpq-xs` only). */
export function PaneCta({
  listing: L,
  actions,
  className,
}: {
  listing: WpListing
  actions: PurchaseActions
  className?: string
}) {
  const t = useTranslations("wigglypop")
  const kind = primaryLabelKey(L)
  const isItem = L.kind === "item"
  const nextBid = (L.currentBid ?? L.price) + (L.bids ? (L.minIncrement ?? 50) : 0)
  const unit = isItem ? (L.items[0]?.unitPrice ?? L.price) : L.price
  return (
    <div className={cn("wp-pane-cta", className)}>
      <Button
        variant="accent"
        size="lg"
        onClick={kind === "bid" ? actions.onBid : kind === "trade" ? actions.onTrade : actions.onBuy}
      >
        {kind === "bid"
          ? t("purchase.bidButton", { amount: fmt(nextBid) })
          : kind === "trade"
            ? t("common.proposeTrade")
            : t("purchase.buyFor", { amount: fmt(unit) })}
      </Button>
    </div>
  )
}
