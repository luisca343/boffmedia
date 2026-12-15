"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpListing } from "../_types/market.types"
import { FORMAT_ICON, FORMAT_LABEL_KEY, countdown, fmt } from "../_utils/format"
import { goodPrice } from "../_utils/pricing"
import { typeTcClass } from "../_utils/typeColors"
import { useConfig, useIsWatched, useToggleWatch, useWpUuid } from "../_hooks/queries"
import { useTypeName } from "../_hooks/useTypeName"
import { useLoginPrompt } from "./modals/LoginPromptModal"
import { Icon, Sprite, SpriteStage } from "./ui"
import { ItemArt } from "./ui/ItemArt"

/**
 * The listing card: the atom of the market. One `.wp-card` markup, two layouts (the
 * `wp-dense` modifier on the grid turns the same card into a row). The title is the one
 * real button; its `::after` stretches over the card so the whole card opens the panel.
 *
 * What a buyer scans for is on the card without opening it: the sprite on its type wall,
 * shiny/legendary tags, the rarity word, IV bars, the price in ₽, «Buen precio» when the
 * ask is under the server's valuation band, the format (on the wall) when it is not a fixed price, the
 * seller and, for auctions, the clock.
 */

/** Price shown for a listing: an auction's current bid, an item's unit price, else the ask. */
export function listingPrice(L: WpListing): number {
  if (L.kind === "item") return L.items[0]?.unitPrice ?? L.price
  if (L.format === "auction") return L.currentBid ?? L.price
  return L.price
}

/**
 * The wall a listing's art stands on: the first type for a Pokémon, the neutral item tint
 * otherwise. `children` sit on the wall over the art (the card's format tag).
 */
export function ListingWall({
  listing: L,
  hero = false,
  className,
  children,
}: {
  listing: WpListing
  hero?: boolean
  className?: string
  children?: ReactNode
}) {
  const mon = L.mons[0]
  // A Lote: the first Pokémon set the wall, the others stack on it (four on a card, six in the panel).
  if (L.kind === "bundle" && L.mons.length > 1 && mon) {
    return (
      <SpriteStage mon={mon} className={className}>
        <span className="wp-lotpile">
          {L.mons.slice(0, hero ? 6 : 4).map((m, i) => (
            <Sprite key={i} mon={m} className="wp-spr" />
          ))}
        </span>
        {children}
      </SpriteStage>
    )
  }
  if (mon) {
    return (
      <SpriteStage mon={mon} className={className}>
        <Sprite mon={mon} hero={hero} className={cn("wp-spr", hero && "wp-hero")} />
        {children}
      </SpriteStage>
    )
  }
  return (
    <div className={cn("wp-twall", typeTcClass("item"), className)}>
      <ItemArt itemId={L.items[0]?.itemId} size={hero ? 104 : 64} />
      {children}
    </div>
  )
}

/** A ticking clock: amber under a day, red under an hour, grey once over. */
export function WpTimer({ endsAt, className }: { endsAt: string; className?: string }) {
  const t = useTranslations("wigglypop")
  const over = t("status.auctionEnded")
  const [now, setNow] = useState(() => countdown(endsAt, over))
  useEffect(() => {
    setNow(countdown(endsAt, over))
    const id = setInterval(() => setNow(countdown(endsAt, over)), 1000)
    return () => clearInterval(id)
  }, [endsAt, over])
  return (
    <span className={cn("wp-timer wp-num", now.urgent && "wp-hot", now.over && "wp-done", className)}>
      <Icon name="clock" size={13} />
      {now.text}
    </span>
  )
}

export function IvBars({ ivs, label }: { ivs: number[]; label: string }) {
  return (
    <span className="wp-ivm" role="img" aria-label={label}>
      {ivs.map((v, i) => (
        <span
          key={i}
          className={cn(v === 31 && "wp-max", v < 16 && "wp-low")}
          style={{ height: `${Math.max(3, Math.round((v / 31) * 14))}px` }}
        />
      ))}
    </span>
  )
}

export function TypeChips({ types }: { types: string[] }) {
  const typeName = useTypeName()
  return (
    <>
      {types.map((ty) => (
        <span key={ty} className={cn("wp-tchip", typeTcClass(ty))}>
          <i className="wp-tdot" />
          {typeName(ty)}
        </span>
      ))}
    </>
  )
}

/**
 * The heart: saves the listing to Guardados. Flips at once and rolls back if the server
 * refuses (`useToggleWatch`). Signed out it opens the login prompt instead of doing nothing.
 */
export function WatchButton({
  id,
  name,
  className,
}: {
  id: number
  name: string
  /** `wp-fav` on the card (floats top-right); `wp-ibtn wp-sm` in the panel bar. */
  className: string
}) {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const ask = useLoginPrompt((s) => s.ask)
  const watched = useIsWatched(id)
  const toggle = useToggleWatch()
  return (
    <button
      type="button"
      className={cn(className, watched && "wp-on")}
      aria-pressed={watched}
      aria-label={t(watched ? "common.unwatchNamed" : "common.watchNamed", { name })}
      onClick={() => (uuid ? toggle.mutate(id) : ask())}
    >
      <Icon name="heart" size={18} filled={watched} className="wp-i" />
    </button>
  )
}

export interface ListingCardProps {
  listing: WpListing
  onOpen: () => void
  /** The listing open in the side panel: ringed so the grid shows where you are. */
  open?: boolean
}

export function ListingCard({ listing: L, onOpen, open = false }: ListingCardProps) {
  const t = useTranslations("wigglypop")
  const { data: config } = useConfig()
  const mon = L.mons[0]
  const isItem = L.kind === "item"
  const isLot = L.kind === "bundle"
  const price = listingPrice(L)
  const good = !isItem && L.format === "fixed" && config ? goodPrice(price, L.value, config.goodPricePct) : null
  const item = L.items[0]
  const title = isLot ? L.title : mon ? mon.name : (item?.name ?? L.title)
  const unavailable = L.status !== "activo"

  return (
    <article data-wp-card={L.id} className={cn("wp-card", open && "wp-open")}>
      <ListingWall listing={L}>
        {L.format !== "fixed" && !isItem && (
          <span className="wp-tag wp-fmtline">
            <Icon name={FORMAT_ICON[L.format]} size={11} />
            {t(FORMAT_LABEL_KEY[L.format])}
          </span>
        )}
      </ListingWall>
      <WatchButton id={L.id} name={title} className="wp-ibtn wp-fav" />
      <div className="wp-tags">
        {isLot && <span className="wp-tag">{t("card.lotTag")}</span>}
        {!isLot && mon?.shiny && (
          <span className="wp-tag wp-shiny">
            <Icon name="sparkles" size={11} />
            {t("common.shinyBadge")}
          </span>
        )}
        {!isLot && mon?.legendary && <span className="wp-tag wp-legend">{t("common.legendaryBadge")}</span>}
        {unavailable && <span className="wp-tag wp-gone">{t(`status.listing.${L.status}`)}</span>}
      </div>

      <div className="wp-cb">
        <div className="wp-row" style={{ gap: 6 }}>
          <button type="button" className="wp-hit wp-grow" onClick={onOpen}>
            {title}
          </button>
          <span className="wp-lv wp-num">
            {isLot ? t("card.lotCount", { count: L.mons.length }) : mon ? t("common.levelDot", { level: mon.level }) : item ? `×${fmt(item.qty)}` : ""}
          </span>
        </div>

        {isLot ? (
          <span className="wp-muted wp-trunc" style={{ fontSize: 12.5 }}>
            {L.mons.map((m) => m.name).join(" · ")}
          </span>
        ) : mon ? (
          <>
            <div className="wp-row wp-wrap" style={{ gap: "4px 10px" }}>
              <TypeChips types={mon.types} />
            </div>
            <div className="wp-row wp-wrap" style={{ gap: "4px 8px" }}>
              <IvBars ivs={mon.ivs} label={t("card.ivPercent", { pct: mon.ivPct })} />
              <span className="wp-nowrap" style={{ fontWeight: 700, fontSize: 12.5 }}>
                {t("card.ivPercent", { pct: mon.ivPct })}
              </span>
              <span className={cn("wp-rar", `wp-${L.rarity}`)} style={{ marginLeft: "auto" }}>
                {t(`status.rarity.${L.rarity}`)}
              </span>
            </div>
          </>
        ) : (
          <span className="wp-muted" style={{ fontSize: 12.5 }}>
            {item?.category ?? t("card.itemFallback")}
          </span>
        )}

        <div className="wp-row wp-wrap" style={{ gap: "4px 8px", minHeight: 26 }}>
          {L.format === "trade" ? (
            <span className="wp-trunc" style={{ fontWeight: 700, color: "rgb(var(--wp-accent-ink))" }}>
              {(L.wants ?? []).length > 0 ? (L.wants ?? []).join(" · ") : t("card.openToAny")}
            </span>
          ) : (
            <>
              <span className="wp-price wp-num">
                <span className="wp-rub">₽</span>
                {fmt(price)}
              </span>
              {isItem && <span className="wp-faint" style={{ fontSize: 12.5, fontWeight: 600 }}>{t("card.perUnit")}</span>}
              {L.format === "auction" && (
                <span className="wp-faint" style={{ fontSize: 12.5, fontWeight: 600 }}>
                  {t("common.bidsCount", { count: L.bids ?? 0 })}
                </span>
              )}
              {L.format === "offer" && (
                <span className="wp-faint" style={{ fontSize: 12.5, fontWeight: 600 }}>
                  {t("card.acceptsOffers")}
                </span>
              )}
              {good?.good && <span className="wp-chip wp-ok">{t("card.goodPrice")}</span>}
            </>
          )}
        </div>

        <div className="wp-foot">
          <span className="wp-trunc wp-grow">{L.seller.username}</span>
          {L.format === "auction" && L.endsAt && <WpTimer endsAt={L.endsAt} />}
        </div>
      </div>
    </article>
  )
}
