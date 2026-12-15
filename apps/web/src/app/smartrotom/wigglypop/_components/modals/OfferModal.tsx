"use client"

import Link from "next/link"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpListing } from "../../_types/market.types"
import { dealRef } from "../../_utils/deals"
import { fmt } from "../../_utils/format"
import { protection } from "../../_utils/pricing"
import { wpErrorKey } from "../../_utils/errors"
import { MARKET_PATH } from "../../_hooks/useMarketUrl"
import { useConfig, useCreateOffer, useUserOffers, useWpUuid } from "../../_hooks/queries"
import { Button, Icon, Modal, ModalHead } from "../ui"
import { buttonClasses } from "../ui/Button"
import { AmountField, ListingLrow } from "./AmountField"

const STEP = 50
const PRESETS = [70, 80, 90, 100]

/**
 * Name your price (scene ofertar). Any amount above zero is valid: there is no minimum
 * percentage, and the verdict under the field is advice about the seller's likely answer, not a
 * rule. Items take a quantity, and the reference price scales with it. Nothing is charged now;
 * accepting creates the order and takes the escrow. One pending offer per buyer and listing: if
 * the player already has one, the dialog shows it (and links to its deal) instead of a second form.
 */
export function OfferModal({ listing: L, onClose }: { listing: WpListing; onClose: () => void }) {
  const t = useTranslations("wigglypop")
  const me = useWpUuid()
  const { data: config } = useConfig()
  const { data: offers } = useUserOffers()
  const createOffer = useCreateOffer()

  const item = L.kind === "item" ? L.items[0] : undefined
  const [qty, setQty] = useState(1)
  const units = item ? qty : 1
  const ref = item ? item.unitPrice * units : L.price
  const [amount, setAmount] = useState(() => Math.max(STEP, Math.round((ref * 0.85) / STEP) * STEP))

  const existing =
    offers?.find(
      (o) =>
        o.listingId === L.id &&
        o.buyerUuid === me &&
        (o.status === "pendiente" || o.status === "contraoferta") &&
        (!o.expiresAt || Date.parse(o.expiresAt) > Date.now()),
    ) ?? null

  const pct = ref > 0 ? Math.round((amount / ref) * 100) : 0
  const verdict =
    pct < 70
      ? { tone: "wp-low", text: t("modal.offer.verdictRejected") }
      : pct < 90
        ? { tone: "wp-mid", text: t("modal.offer.verdictNegotiable") }
        : { tone: "wp-ok", text: t("modal.offer.verdictLikely") }
  const total = amount + (config ? protection(amount, config.feeRate) : 0)
  const ttl = config?.offerTtlHours ?? 48

  return (
    <Modal label={t("modal.offer.title")} onClose={onClose}>
      <ModalHead title={t("modal.offer.title")} onClose={onClose} />
      <div className="wp-dlg-body">
        <ListingLrow listing={L} />

        {existing ? (
          <div className="wp-note wp-warn" role="status">
            <Icon name="info" size={18} className="wp-i" />
            <div className="wp-col" style={{ gap: 8 }}>
              <span>
                <b>{t("modal.offer.existingTitle")}</b>{" "}
                {t(existing.status === "contraoferta" ? "modal.offer.existingCounter" : "modal.offer.existingBody", {
                  amount: fmt(existing.status === "contraoferta" && existing.counterAmount ? existing.counterAmount : existing.amount),
                })}
              </span>
              <Link
                href={`${MARKET_PATH}/tratos?trato=${dealRef({ type: "offer", id: existing.id })}`}
                className={buttonClasses({ variant: "neutral", size: "sm" })}
                onClick={onClose}
              >
                {t("modal.offer.existingLink")}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <span className="wp-muted" style={{ fontWeight: 600 }}>
              {t(item ? "modal.offer.leadItem" : "modal.offer.lead", { price: fmt(ref), value: fmt(L.value) })}
            </span>

            {item && (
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

            <AmountField label={t("modal.offer.yourOffer")} value={amount} onChange={setAmount} step={STEP} />

            <div className="wp-presets">
              {PRESETS.map((n) => (
                <Button
                  key={n}
                  variant={pct === n ? "soft" : "neutral"}
                  size="sm"
                  onClick={() => setAmount(Math.max(STEP, Math.round((ref * n) / 100 / STEP) * STEP))}
                >
                  {n}%
                </Button>
              ))}
              <span className="wp-faint" style={{ alignSelf: "center", fontSize: 12.5 }}>
                {t("modal.offer.ofPrice")}
              </span>
            </div>

            {amount > 0 && (
              <div className={cn("wp-verdict", verdict.tone)}>
                {verdict.text} · {t("modal.offer.pctOfPrice", { pct })}
              </div>
            )}

            <p className="wp-faint" style={{ fontSize: 13, textWrap: "pretty" }}>
              {t("modal.offer.hint", { total: fmt(total), hours: ttl })}
            </p>
          </>
        )}

        {createOffer.isError && (
          <div className="wp-verdict wp-low" role="alert">
            <Icon name="alert" size={15} />
            {t(wpErrorKey(createOffer.error))}
          </div>
        )}
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        {!existing && (
          <Button
            variant="accent"
            loading={createOffer.isPending}
            disabled={amount <= 0}
            onClick={() =>
              createOffer.mutate(
                { listingId: L.id, amount, qty: item ? units : undefined },
                { onSuccess: onClose },
              )
            }
          >
            <Icon name="handshake" size={16} />
            {t("modal.offer.submitButton", { amount: fmt(amount) })}
          </Button>
        )}
      </div>
    </Modal>
  )
}
