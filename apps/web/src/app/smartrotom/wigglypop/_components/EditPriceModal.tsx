"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpListing } from "../_types/market.types"
import { fmt } from "../_utils/format"
import { goodPrice } from "../_utils/pricing"
import { wpErrorKey } from "../_utils/errors"
import { useConfig, usePatchListing } from "../_hooks/queries"
import { Button, Icon, Modal, ModalHead, toast } from "./ui"
import { ListingWall } from "./ListingCard"

const STEP = 50

/**
 * Reprice a listing (scene editar-precio). The valuation is an anchor, never imposed. An
 * auction without bids reprices its starting bid; one with bids is frozen and never gets
 * here (the server refuses it as well and the mapped message shows in the dialog).
 */
export function EditPriceModal({
  listing: L,
  onClose,
}: {
  listing: WpListing
  onClose: () => void
}) {
  const t = useTranslations("wigglypop")
  const { data: cfg } = useConfig()
  const patch = usePatchListing()
  const current = L.format === "auction" ? (L.currentBid ?? L.price) : L.price
  const [price, setPrice] = useState(current)

  const ref = L.kind === "item" ? 0 : L.value
  const g = cfg && ref > 0 && price > 0 ? goodPrice(price, ref, cfg.goodPricePct) : null
  const verdict = g
    ? g.good
      ? { tone: "wp-ok", text: t("modal.editPrice.verdictGood", { pct: Math.round((price / ref) * 100) }) }
      : g.pct > 15
        ? { tone: "wp-mid", text: t("modal.editPrice.verdictAbove", { pct: Math.round((price / ref) * 100) }) }
        : { tone: "wp-ok", text: t("modal.editPrice.verdictInline") }
    : null

  const label =
    L.kind === "item" ? t("modal.editPrice.labelUnit") : L.format === "auction" ? t("modal.editPrice.labelBid") : t("modal.editPrice.label")
  const save = () =>
    patch.mutate(
      { id: L.id, patch: { price } },
      {
        onSuccess: () => {
          toast(t("toast.priceUpdated"), "success")
          onClose()
        },
      },
    )

  return (
    <Modal label={t("modal.editPrice.title")} onClose={onClose}>
      <ModalHead title={t("modal.editPrice.title")} onClose={onClose} />
      <div className="wp-dlg-body">
        <div className="wp-lrow">
          <ListingWall listing={L} className="wp-thumb" />
          <div className="wp-col wp-grow" style={{ gap: 0 }}>
            <b className="wp-trunc">{L.title}</b>
            <span className="wp-muted wp-trunc" style={{ fontSize: 12.5 }}>
              {L.mons[0]
                ? t("common.levelIvPercent", { level: L.mons[0].level, pct: L.mons[0].ivPct })
                : (L.items[0]?.category ?? "")}
            </span>
          </div>
        </div>
        <span className="wp-muted" style={{ fontWeight: 600 }}>
          {ref > 0 ? t("modal.editPrice.valuation", { price: fmt(ref) }) : t("modal.editPrice.current", { price: fmt(current) })}
        </span>

        <div className="wp-field">
          <span className="wp-lab">{label}</span>
          <div className="wp-row">
            <button
              type="button"
              className="wp-ibtn wp-line"
              aria-label={t("modal.editPrice.decAria", { step: STEP })}
              onClick={() => setPrice(Math.max(0, price - STEP))}
            >
              <Icon name="minus" size={16} />
            </button>
            <label className="wp-money-inp wp-grow">
              <span className="wp-rub">₽</span>
              <input
                inputMode="numeric"
                aria-label={label}
                value={price || ""}
                placeholder="0"
                onChange={(e) => setPrice(parseInt(e.target.value.replace(/\D/g, "").slice(0, 7), 10) || 0)}
              />
            </label>
            <button
              type="button"
              className="wp-ibtn wp-line"
              aria-label={t("modal.editPrice.incAria", { step: STEP })}
              onClick={() => setPrice(Math.min(9_999_999, price + STEP))}
            >
              <Icon name="plus" size={16} />
            </button>
          </div>
        </div>
        {ref > 0 && (
          <Button variant="neutral" size="sm" style={{ alignSelf: "flex-start" }} onClick={() => setPrice(ref)}>
            {t("modal.editPrice.useValuation", { price: fmt(ref) })}
          </Button>
        )}
        {verdict && <div className={cn("wp-verdict", verdict.tone)}>{verdict.text}</div>}
        {patch.isError && (
          <div className="wp-verdict wp-low" role="alert">
            <Icon name="alert" size={15} />
            {t(wpErrorKey(patch.error))}
          </div>
        )}
        <p className="wp-faint" style={{ fontSize: 13 }}>
          {t("modal.editPrice.hint")}
        </p>
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("modal.editPrice.cancel")}
        </Button>
        <Button
          variant="accent"
          disabled={!price || price === current}
          loading={patch.isPending}
          onClick={save}
        >
          {t("modal.editPrice.saveButton", { price: fmt(price) })}
        </Button>
      </div>
    </Modal>
  )
}
