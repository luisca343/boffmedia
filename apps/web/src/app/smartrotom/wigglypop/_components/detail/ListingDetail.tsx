"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { MARKET_PATH } from "../../_hooks/useMarketUrl"
import { FORMAT_ICON, FORMAT_LABEL_KEY, fmt, timeAgo } from "../../_utils/format"
import { useBids, useConfig, useListing, usePriceHistory, useWpUuid } from "../../_hooks/queries"
import { useTypeName } from "../../_hooks/useTypeName"
import { wpIsNotFound } from "../../_utils/errors"
import { useOnline } from "../shell/Banners"
import { BuyModal } from "../modals/BuyModal"
import { BidModal } from "../modals/BidModal"
import { OfferModal } from "../modals/OfferModal"
import { TradeModal } from "../modals/TradeModal"
import { useLoginPrompt } from "../modals/LoginPromptModal"
import { EditPriceModal } from "../EditPriceModal"
import { AskSellerModal } from "../modals/AskSellerModal"
import { ListingWall, TypeChips, WatchButton } from "../ListingCard"
import { Button, Icon, PriceChart, Sprite, SpriteStage, toast, type IconName } from "../ui"
import { buttonClasses } from "../ui/Button"
import { MonSpecs, genderSymbol } from "./MonSpecs"
import { PaneCta, PurchasePanel, type PurchaseActions } from "./PurchasePanel"

type Sheet = null | "buy" | "bid" | "offer" | "trade" | "edit" | "ask"

function avatarHue(uuid: string): number {
  let h = 0
  for (let i = 0; i < uuid.length; i++) h = (h * 31 + uuid.charCodeAt(i)) % 360
  return h
}

/** A player's tile: initials on a hue derived from the uuid (there is no avatar column). */
export function SellerAva({
  seller,
  size,
}: {
  seller: { uuid: string; username: string }
  size?: "sm" | "lg"
}) {
  const initials = seller.username.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase()
  return (
    <span
      className={cn("wp-ava", size === "lg" && "wp-lg", size === "sm" && "wp-sm")}
      style={{ background: `hsl(${avatarHue(seller.uuid)} 42% 42%)` }}
      aria-hidden="true"
    >
      {initials}
    </span>
  )
}

/** `true` unless the browser reports offline. */
function useIsOffline(): boolean {
  return !useOnline()
}

/**
 * The listing panel: the market's second column (a full overlay at `wpq-md`, a full
 * page at `wpq-sm`). It is the whole detail of one listing, so the buyer never leaves the
 * grid: art, state, the buybox, last bids, the valuation with real sales, the sheet,
 * the seller. Focus moves to the heading on open and returns to the card on close; Esc
 * closes it. Opening it is what counts the view (one GET per open).
 */
export function ListingDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const ask = useLoginPrompt((s) => s.ask)
  const offline = useIsOffline()
  const [sheet, setSheet] = useState<Sheet>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  const { data: L, isLoading, isError, error, refetch, isFetching } = useListing(id)
  const typeName = useTypeName()
  const { data: config } = useConfig()
  const mon = L?.mons[0]
  const isAuction = L?.format === "auction"
  const { data: bids } = useBids(isAuction ? id : null)
  const { data: history } = usePriceHistory(L?.kind === "mon" ? (mon?.dex ?? null) : null)

  // Focus the heading once the listing is there; give focus back to the card on close.
  useEffect(() => {
    if (L) heading.current?.focus()
  }, [L?.id])
  useEffect(
    () => () => {
      document.querySelector<HTMLElement>(`[data-wp-card="${id}"] .wp-hit`)?.focus()
    },
    [id],
  )
  useEffect(() => {
    if (sheet !== null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [sheet, onClose])

  const copyLink = () => {
    void navigator.clipboard
      ?.writeText(`${window.location.origin}${MARKET_PATH}?anuncio=${id}`)
      .then(() => toast(t("detail.linkCopied"), "success"))
  }

  const bar = (crumb: string, icon: IconName, code?: string) => (
    <div className="wp-pane-bar">
      <button type="button" className="wp-ibtn wp-sm" aria-label={t("detail.closePanel")} onClick={onClose}>
        <Icon name="arrowL" size={18} />
      </button>
      <span className="wp-chip">
        <Icon name={icon} size={13} />
        {crumb}
      </span>
      <span className="wp-faint wp-grow wp-trunc" style={{ fontSize: 12 }}>
        {code}
      </span>
      {L && (
        <button type="button" className="wp-ibtn wp-sm" aria-label={t("detail.copyLink")} onClick={copyLink}>
          <Icon name="arrowUR" size={17} />
        </button>
      )}
      {L && uuid !== L.seller.uuid && (
        <WatchButton id={L.id} name={L.kind === "bundle" ? L.title : (L.mons[0]?.name ?? L.items[0]?.name ?? L.title)} className="wp-ibtn wp-sm" />
      )}
    </div>
  )

  if (isLoading) {
    return (
      <aside className="wp-pane" aria-label={t("detail.paneAria")} aria-busy="true">
        {bar("…", "tag")}
        <div className="wp-pane-scroll" role="status">
          <div className="wp-sk" style={{ height: 250, borderRadius: 20 }} />
          <div className="wp-sk" style={{ height: 30, width: "60%" }} />
          <div className="wp-sk" style={{ height: 120 }} />
        </div>
      </aside>
    )
  }

  // Only a listing the server says is not there reads as gone; any other failure is a load error.
  if (isError && !wpIsNotFound(error)) {
    return (
      <aside className="wp-pane" aria-label={t("detail.paneAria")}>
        {bar(t("detail.breadcrumbMarket"), "store")}
        <div className="wp-pane-scroll">
          <div className="wp-empty wp-bad" role="alert">
            <span className="wp-ring">
              <Icon name="alert" size={30} />
            </span>
            <h3 ref={heading} tabIndex={-1}>
              {t("detail.loadErrorTitle")}
            </h3>
            <p>{t("detail.loadErrorBody")}</p>
            <div className="wp-row wp-wrap" style={{ justifyContent: "center" }}>
              <Button variant="accent" loading={isFetching} onClick={() => void refetch()}>
                {t("mercado.retry")}
              </Button>
              <Button variant="neutral" onClick={onClose}>
                {t("detail.backToMarket")}
              </Button>
            </div>
          </div>
        </div>
      </aside>
    )
  }

  if (isError || !L) {
    return (
      <aside className="wp-pane" aria-label={t("detail.paneAria")}>
        {bar(t("detail.breadcrumbMarket"), "store")}
        <div className="wp-pane-scroll">
          <div className="wp-empty">
            <span className="wp-ring">
              <Icon name="search" size={30} />
            </span>
            <h3 ref={heading} tabIndex={-1}>
              {t("detail.goneTitle")}
            </h3>
            <p>{t("detail.goneBody")}</p>
            <Button variant="accent" onClick={onClose}>
              {t("detail.backToMarket")}
            </Button>
          </div>
        </div>
      </aside>
    )
  }

  const own = !!uuid && L.seller.uuid === uuid
  const isItem = L.kind === "item"
  const isLot = L.kind === "bundle"
  const item = L.items[0]
  const ended = L.format === "auction" && !!L.endsAt && new Date(L.endsAt).getTime() <= Date.now()
  const active = L.status === "activo" && !ended
  const canAct = active && !own && !offline
  const youTop = !!uuid && !ended && !!bids?.[0] && bids[0].bidderUuid === uuid

  const gated = (fn: () => void) => () => (uuid ? fn() : ask())
  const actions: PurchaseActions = {
    onBuy: gated(() => setSheet("buy")),
    onOffer: gated(() => setSheet("offer")),
    onBid: gated(() => setSheet("bid")),
    onTrade: gated(() => setSheet("trade")),
  }

  let state: { icon: "info" | "clock"; title: string; body: string } | null = null
  if (!own) {
    if (L.status === "vendido") state = { icon: "info", title: t("detail.soldTitle"), body: t("detail.soldBody") }
    else if (L.status === "pausado") state = { icon: "info", title: t("detail.pausedTitle"), body: t("detail.pausedBody") }
    else if (L.status === "cancelado") state = { icon: "info", title: t("detail.goneTitle"), body: t("detail.goneBody") }
    else if (ended)
      state = {
        icon: "clock",
        title: t("detail.endedTitle"),
        body: L.bids ? t("detail.endedWithBids", { amount: fmt(L.currentBid ?? L.price) }) : t("detail.endedNoBids"),
      }
  }
  const canEditPrice = own && active && L.format !== "trade" && !(L.format === "auction" && (L.bids ?? 0) > 0)
  const ownText =
    L.status === "pausado"
      ? t("detail.ownPaused")
      : L.status === "vendido"
        ? t("detail.ownSold")
        : L.format === "auction" && L.bids
          ? t("detail.ownHasBids")
          : t("detail.ownDefault")

  return (
    <aside className="wp-pane" aria-label={t("detail.paneAria")}>
      {bar(t(FORMAT_LABEL_KEY[L.format]), FORMAT_ICON[L.format], L.code)}

      <div className="wp-pane-scroll">
        <ListingWall listing={L} hero className="wp-hero" />

        <div className="wp-col" style={{ gap: 8 }}>
          <h1 className="wp-ld-title" ref={heading} tabIndex={-1}>
            {isLot ? L.title : mon ? mon.name : (item?.name ?? L.title)}
            {!isLot && mon && genderSymbol(mon.gender) && (
              <span className="wp-faint" style={{ fontSize: 20 }} aria-label={t(mon.gender === "male" ? "specs.male" : "specs.female")}>
                {genderSymbol(mon.gender)}
              </span>
            )}
            {!isLot && mon?.shiny && (
              <span className="wp-chip wp-gold">
                <Icon name="sparkles" size={12} />
                {t("common.shinyBadge")}
              </span>
            )}
            {!isLot && mon?.legendary && <span className="wp-chip wp-ink">{t("common.legendaryBadge")}</span>}
          </h1>
          <div className="wp-row wp-wrap" style={{ gap: "4px 12px" }}>
            {isLot ? (
              <>
                <span className="wp-chip wp-ink">{t("card.lotTag")}</span>
                <b>{t("card.lotCount", { count: L.mons.length })}</b>
              </>
            ) : mon ? (
              <>
                <b>{t("specs.levelChip", { level: mon.level })}</b>
                <TypeChips types={mon.types} />
                <span className={cn("wp-rar", `wp-${L.rarity}`)}>{t(`status.rarity.${L.rarity}`)}</span>
              </>
            ) : (
              <span className="wp-muted">{item ? t("detail.itemsAvailable", { qty: fmt(item.qty) }) : null}</span>
            )}
          </div>
        </div>

        {state && (
          <div className="wp-note">
            <Icon name={state.icon} size={18} className="wp-i" />
            <span>
              <b>{state.title}.</b> {state.body}
            </span>
          </div>
        )}
        {own && (
          <div className="wp-note wp-info">
            <Icon name="eye" size={18} className="wp-i" />
            <div className="wp-col" style={{ gap: 8 }}>
              <span>
                <b>{t("detail.ownTitle")}</b> {ownText}
              </span>
              <div className="wp-row wp-wrap">
                {canEditPrice && (
                  <Button variant="neutral" size="sm" onClick={() => setSheet("edit")}>
                    {t("detail.editPrice")}
                  </Button>
                )}
                <Link href="/smartrotom/wigglypop/puesto" className={buttonClasses({ variant: "neutral", size: "sm" })}>
                  {t("detail.goMyStall")}
                </Link>
              </div>
            </div>
          </div>
        )}

        <PurchasePanel
          listing={L}
          feeRate={config?.feeRate ?? null}
          goodPct={config?.goodPricePct ?? null}
          canAct={canAct}
          youTop={youTop}
          actions={actions}
        />

        {isItem && item && (
          <section className="wp-sec">
            <div className="wp-kv">
              <div>
                <small>{t("detail.quantity")}</small>
                <b>{fmt(item.qty)}</b>
              </div>
              <div>
                <small>{t("detail.unitPrice")}</small>
                <b>₽{fmt(item.unitPrice)}</b>
              </div>
              <div>
                <small>{t("detail.itemsTotal")}</small>
                <b>₽{fmt(item.unitPrice * item.qty)}</b>
              </div>
            </div>
            <div className="wp-note">
              <Icon name="info" size={18} className="wp-i" />
              <span>{t("detail.itemNote")}</span>
            </div>
          </section>
        )}

        {isAuction && bids && bids.length > 0 && (
          <section className="wp-sec">
            <h2>{t("detail.lastBids")}</h2>
            <div className="wp-col" style={{ gap: 0 }}>
              {bids.slice(0, 4).map((b, i, arr) => (
                <div key={b.id} className={cn("wp-bidrow", i === arr.length - 1 && "wp-last")}>
                  <b className="wp-grow wp-trunc">{b.bidderUuid === uuid ? t("detail.you") : b.bidderName}</b>
                  <span className="wp-faint">{timeAgo(b.createdAt)}</span>
                  <span className="wp-price wp-num" style={{ fontSize: 14 }}>
                    <span className="wp-rub">₽</span>
                    {fmt(b.amount)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {isLot && (
          <section className="wp-sec">
            <h2>{t("detail.lotIncludes")}</h2>
            <div className="wp-col" style={{ gap: 6 }}>
              {L.mons.map((m, i) => (
                <div key={i} className="wp-lrow">
                  <SpriteStage mon={m} className="wp-thumb">
                    <Sprite mon={m} className="wp-spr" />
                  </SpriteStage>
                  <div className="wp-col wp-grow" style={{ gap: 0, minWidth: 0 }}>
                    <b className="wp-trunc">
                      {m.name}
                      {m.shiny ? ` · ${t("common.shinyBadge")}` : ""}
                    </b>
                    <span className="wp-muted" style={{ fontSize: 12.5 }}>
                      {t("common.levelIvPercent", { level: m.level, pct: m.ivPct })} · {m.types.map(typeName).join(" / ")}
                    </span>
                  </div>
                  <span className="wp-price wp-num" style={{ fontSize: 13 }}>
                    <span className="wp-rub">₽</span>
                    {fmt(m.value)}
                  </span>
                </div>
              ))}
            </div>
            <div className="wp-valbox">
              <div className="wp-col wp-grow" style={{ gap: 1 }}>
                <span className="wp-kick" style={{ color: "rgb(var(--wp-money))" }}>
                  {t("detail.lotValuationTitle")}
                </span>
                <span className="wp-price wp-md wp-num">
                  <span className="wp-rub">₽</span>
                  {fmt(L.value)}
                </span>
                <span className="wp-muted" style={{ fontSize: 12.5 }}>
                  {t("detail.lotValuationNote", { count: L.mons.length })}
                </span>
              </div>
            </div>
            <div className="wp-note">
              <Icon name="info" size={18} className="wp-i" />
              <span>{t("detail.lotWholeNote")}</span>
            </div>
          </section>
        )}

        {mon && !isLot && (
          <div className="wp-valbox">
            <div className="wp-col wp-grow" style={{ gap: 1 }}>
              <span className="wp-kick" style={{ color: "rgb(var(--wp-money))" }}>
                {t("detail.valuationTitle")}
              </span>
              <span className="wp-price wp-md wp-num">
                <span className="wp-rub">₽</span>
                {fmt(L.value)}
              </span>
              <span className="wp-muted" style={{ fontSize: 12.5 }}>
                {history && history.length >= 2
                  ? t("detail.realSalesOf", { species: mon.species })
                  : t("detail.noSalesNote")}
              </span>
            </div>
            {history && history.length >= 2 && (
              <div style={{ width: 150 }}>
                <PriceChart data={history} height={44} />
              </div>
            )}
          </div>
        )}

        {mon && !isLot && <MonSpecs mon={mon} />}

        {L.note && (
          <section className="wp-sec">
            <h2>{t("detail.sellerNote")}</h2>
            <p className="wp-muted">{L.note}</p>
          </section>
        )}

        {!own && (
          <div className="wp-seller">
            <SellerAva seller={L.seller} />
            <div className="wp-col wp-grow" style={{ gap: 1 }}>
              <b className="wp-trunc">{L.seller.username}</b>
              <span className="wp-row" style={{ fontSize: 12.5, gap: 8 }}>
                {L.seller.rating !== null ? (
                  <span className="wp-stars">
                    <Icon name="star" size={13} filled className="wp-i" />
                    {L.seller.rating.toFixed(1)}
                  </span>
                ) : (
                  <span className="wp-chip">{t("detail.newSeller")}</span>
                )}
                <span className="wp-muted">{t("detail.salesCount", { count: L.seller.sales })}</span>
              </span>
            </div>
            <div className="wp-col" style={{ gap: 6 }}>
              <Button variant="neutral" size="sm" onClick={gated(() => setSheet("ask"))}>
                <Icon name="chat" size={15} />
                {t("ask.button")}
              </Button>
              <Link
                href={`/smartrotom/wigglypop/vendedor/${L.seller.uuid}`}
                className={buttonClasses({ variant: "ghost", size: "sm" })}
              >
                {t("detail.viewStall")}
              </Link>
            </div>
          </div>
        )}

        <span className="wp-faint" style={{ fontSize: 12.5 }}>
          {t("detail.meta", { views: fmt(L.views), ago: timeAgo(L.createdAt) })}
        </span>
      </div>

      {canAct && <PaneCta listing={L} actions={actions} />}

      {sheet === "buy" && <BuyModal listing={L} onClose={() => setSheet(null)} />}
      {sheet === "bid" && <BidModal listing={L} onClose={() => setSheet(null)} />}
      {sheet === "offer" && <OfferModal listing={L} onClose={() => setSheet(null)} />}
      {sheet === "trade" && <TradeModal listing={L} onClose={() => setSheet(null)} />}
      {sheet === "edit" && <EditPriceModal listing={L} onClose={() => setSheet(null)} />}
      {sheet === "ask" && <AskSellerModal other={L.seller} listing={L} onClose={() => setSheet(null)} />}
    </aside>
  )
}
