"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpOfferDeal } from "../../_types/market.types"
import { fmt } from "../../_utils/format"
import { wpErrorKey } from "../../_utils/errors"
import { useConfig, useOfferAction } from "../../_hooks/queries"
import { Button, Icon, Modal, ModalHead } from "../ui"
import { AmountField, ListingLrow } from "./AmountField"

const STEP = 50

/**
 * The seller answers an offer with a price of their own (scene contraoferta). It has to land
 * above the offer and, when the listing price is known, not above it; the verdict says it sits
 * between the two. The buyer then has until the offer lapses to accept or decline. Sending it
 * does not extend the deadline.
 */
export function CounterOfferModal({ deal: d, onClose }: { deal: WpOfferDeal; onClose: () => void }) {
  const t = useTranslations("wigglypop")
  const { data: config } = useConfig()
  const action = useOfferAction()
  const L = d.listing
  const price = L?.price ?? 0
  const min = d.offer.amount + 1
  const max = price > d.offer.amount ? price : undefined
  const [amount, setAmount] = useState(() =>
    Math.max(min, Math.round(((d.offer.amount + (price || d.offer.amount)) / 2) / STEP) * STEP),
  )

  const invalid = amount < min || (max !== undefined && amount > max)

  return (
    <Modal label={t("modal.counter.title", { who: d.counterpart.name })} onClose={onClose}>
      <ModalHead title={t("modal.counter.title", { who: d.counterpart.name })} onClose={onClose} />
      <div className="wp-dlg-body">
        {L && <ListingLrow listing={L} />}
        <span className="wp-muted" style={{ fontWeight: 600 }}>
          {price > 0
            ? t("modal.counter.lead", { offer: fmt(d.offer.amount), price: fmt(price) })
            : t("modal.counter.leadNoPrice", { offer: fmt(d.offer.amount) })}
        </span>

        <AmountField label={t("modal.counter.label")} value={amount} onChange={setAmount} step={STEP} />

        <div className={cn("wp-verdict", invalid ? "wp-low" : "wp-ok")} role={invalid ? "alert" : undefined}>
          {invalid
            ? t(max !== undefined ? "modal.counter.errRange" : "modal.counter.errMin", { min: fmt(min), max: fmt(max ?? 0) })
            : max !== undefined
              ? t("modal.counter.between", { offer: fmt(d.offer.amount), price: fmt(max) })
              : t("modal.counter.above", { offer: fmt(d.offer.amount) })}
        </div>

        <p className="wp-faint" style={{ fontSize: 13, textWrap: "pretty" }}>
          {t("modal.counter.hint", { who: d.counterpart.name, hours: config?.offerTtlHours ?? 48 })}
        </p>

        {action.isError && (
          <div className="wp-verdict wp-low" role="alert">
            <Icon name="alert" size={15} />
            {t(wpErrorKey(action.error))}
          </div>
        )}
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button
          variant="accent"
          loading={action.isPending}
          disabled={invalid}
          onClick={() => action.mutate({ id: d.offer.id, verb: "counter", amount }, { onSuccess: onClose })}
        >
          {t("modal.counter.cta", { amount: fmt(amount) })}
        </Button>
      </div>
    </Modal>
  )
}
