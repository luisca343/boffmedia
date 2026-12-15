"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useTranslations } from "next-intl"
import type { WpListing } from "../../_types/market.types"
import { marketHref } from "../../_hooks/useMarketUrl"
import { fmt } from "../../_utils/format"
import { protection } from "../../_utils/pricing"
import { wpErrorCode, wpErrorKey } from "../../_utils/errors"
import { useBalance, useConfig, useCreateOrder } from "../../_hooks/queries"
import { ListingWall } from "../ListingCard"
import { Button, Icon, Modal, ModalHead } from "../ui"
import { buttonClasses } from "../ui/Button"

/**
 * The pay dialog, three scenes of one flow:
 *
 *   pagar    what you buy, the three money lines, the wallet before and after
 *   saldo    the same, with the balance short: «Te faltan N» and a StarBank link; no pay button
 *   pagado   the order code and «Ver en Tratos»
 *
 * Money moves for real: `POST /orders` debits the buyer's StarBank into the market
 * escrow. The `Idempotency-Key` is minted ONCE per open of this dialog and reused on every
 * retry, so a replay returns the first order instead of charging twice. Errors are shown
 * here (mapped from the code, never the server's text) and the dialog stays open.
 */
export function BuyModal({ listing: L, onClose }: { listing: WpListing; onClose: () => void }) {
  const t = useTranslations("wigglypop")
  const router = useRouter()
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const [qty, setQty] = useState(1)
  const [done, setDone] = useState<{ id: number; code: string; atomic: boolean; total: number } | null>(null)

  const { data: config } = useConfig()
  const { data: balance } = useBalance()
  const createOrder = useCreateOrder({ toastErrors: false })

  const mon = L.mons[0]
  const item = L.items[0]
  const isItem = L.kind === "item"
  const unit = L.format === "auction" && L.buyNow ? L.buyNow : isItem ? (item?.unitPrice ?? L.price) : L.price
  const units = isItem ? qty : 1
  const subtotal = unit * units
  const fee = config ? protection(subtotal, config.feeRate) : 0
  const total = subtotal + fee
  const short = balance !== undefined && total > balance
  const feePct = config ? Math.round(config.feeRate * 1000) / 10 : null

  const errorCode = createOrder.isError ? wpErrorCode(createOrder.error) : undefined
  const gone = errorCode === "WP_LISTING_UNAVAILABLE" || errorCode === "WP_MON_GONE"
  const own = errorCode === "WP_OWN_LISTING"

  const pay = () =>
    createOrder.mutate(
      { lines: [{ listingId: L.id, qty: units }], idempotencyKey },
      {
        onSuccess: (raw: any) =>
          setDone({
            id: raw?.id,
            code: raw?.code ?? "—",
            // The server says which custody path settled it: under atomic custody the order
            // comes back already `completado` and the copy must match what happened.
            atomic: raw?.status === "completado" || config?.custody === "auto",
            total: raw?.total ?? total,
          }),
      },
    )

  if (done) {
    return (
      <Modal label={t("buy.paidAria")} onClose={onClose}>
        <div className="wp-dlg-body" style={{ paddingTop: 26, textAlign: "center", alignItems: "center", display: "flex", flexDirection: "column", gap: 12 }}>
          <span className="wp-done-mark">
            <Icon name="check" size={34} stroke={2.5} />
          </span>
          <h2 className="wp-hd" style={{ fontSize: 22 }}>
            {done.atomic ? t("buy.doneAutoTitle") : t("buy.doneTitle")}
          </h2>
          <p className="wp-muted" style={{ textWrap: "pretty" }}>
            {done.atomic
              ? t("buy.doneAutoBody", { seller: L.seller.username })
              : t("buy.doneBody", { total: fmt(done.total), seller: L.seller.username })}
          </p>
          <span className="wp-chip">{done.code}</span>
        </div>
        <div className="wp-dlg-foot">
          <Button variant="neutral" onClick={onClose}>
            {t("common.keepShopping")}
          </Button>
          <Button
            variant="accent"
            onClick={() => {
              onClose()
              router.push(`/smartrotom/wigglypop/tratos?trato=${done.id}`)
            }}
          >
            {t("buy.viewInDeals")}
          </Button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal label={t("buy.title")} onClose={onClose}>
      <ModalHead title={t("buy.title")} onClose={onClose} />
      <div className="wp-dlg-body">
        <div className="wp-lrow">
          <ListingWall listing={L} className="wp-thumb" />
          <div className="wp-col wp-grow" style={{ gap: 0 }}>
            <b className="wp-trunc">{mon ? mon.name : (item?.name ?? L.title)}</b>
            <span className="wp-muted wp-trunc" style={{ fontSize: 12.5 }}>
              {mon ? t("specs.levelChip", { level: mon.level }) : (item?.category ?? "")} · {L.seller.username}
            </span>
          </div>
        </div>

        {isItem && item && (
          <div className="wp-row wp-between wp-wrap">
            <b>{t("detail.quantity")}</b>
            <div className="wp-row">
              <span className="wp-faint" style={{ fontSize: 12.5 }}>
                {t("buy.qtyOf", { max: fmt(item.qty) })}
              </span>
              <div className="wp-stepper">
                <button type="button" className="wp-ibtn wp-sm" aria-label={t("buy.qtyLess")} disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
                  <Icon name="minus" size={16} />
                </button>
                <b className="wp-num">{qty}</b>
                <button type="button" className="wp-ibtn wp-sm" aria-label={t("buy.qtyMore")} disabled={qty >= item.qty} onClick={() => setQty((q) => Math.min(item.qty, q + 1))}>
                  <Icon name="plus" size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="wp-sum">
          <div className="wp-ln">
            <span>{t("common.price")}</span>
            <b className="wp-num">₽{fmt(subtotal)}</b>
          </div>
          <div className="wp-ln">
            <span>{feePct === null ? t("buy.protection") : t("buy.protectionPct", { pct: feePct })}</span>
            <b className="wp-num">₽{fmt(fee)}</b>
          </div>
          <div className="wp-ln wp-tot">
            <span>{t("common.total")}</span>
            <span className="wp-num">₽{fmt(total)}</span>
          </div>
        </div>

        <div className="wp-wline">
          <span>{t("buy.wallet", { amount: balance === undefined ? "—" : `₽${fmt(balance)}` })}</span>
          {balance !== undefined && (
            <span className={short ? "wp-txt-bad" : "wp-muted"}>
              {short ? t("buy.missing", { amount: fmt(total - balance) }) : t("buy.remaining", { amount: fmt(balance - total) })}
            </span>
          )}
        </div>

        {short && (
          <div className="wp-note wp-bad" role="alert">
            <Icon name="alert" size={18} className="wp-i" />
            <span>
              <b>{t("buy.shortTitle")}</b> {t("buy.shortBody")}{" "}
              <Link href="/smartrotom/starbank" className="underline">
                {t("buy.goStarbank")}
              </Link>
            </span>
          </div>
        )}
        {!short && (
          <div className="wp-note">
            <Icon name="lock" size={18} className="wp-i" />
            <span>
              {t("buy.escrowNote")} {t("buy.handNote")}
            </span>
          </div>
        )}

        {createOrder.isError && (
          <div className="wp-note wp-bad" role="alert">
            <Icon name="alert" size={18} className="wp-i" />
            <div className="wp-col" style={{ gap: 8 }}>
              <span>
                <b>{gone ? t("buy.goneTitle") : own ? t("buy.ownTitle") : t(wpErrorKey(createOrder.error))}</b>
                {gone && ` ${t("buy.goneBody")}`}
              </span>
              {gone && (
                <Link
                  href={marketHref({ q: mon?.species ?? "" })}
                  className={buttonClasses({ variant: "neutral", size: "sm" })}
                  onClick={onClose}
                >
                  {t("buy.seeSimilar")}
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button
          variant="accent"
          loading={createOrder.isPending}
          disabled={short || !config || gone || own}
          onClick={pay}
        >
          {short ? t("common.insufficientBalance") : t("buy.pay", { total: fmt(total) })}
        </Button>
      </div>
    </Modal>
  )
}
