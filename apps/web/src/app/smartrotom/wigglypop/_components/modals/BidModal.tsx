"use client"

import Link from "next/link"
import { useState } from "react"
import { useTranslations } from "next-intl"
import type { WpListing } from "../../_types/market.types"
import { countdown, fmt } from "../../_utils/format"
import { protection } from "../../_utils/pricing"
import { wpErrorKey } from "../../_utils/errors"
import { useBalance, useConfig, usePlaceBid } from "../../_hooks/queries"
import { Button, Icon, Modal, ModalHead } from "../ui"
import { AmountField, ListingLrow } from "./AmountField"

/**
 * A bid (scene pujar). It does not take your money: the escrow is only taken from the winner
 * when the auction closes, so the balance check here is a guard against bidding what you cannot
 * pay, and the dialog says so. The server decides every bid with one conditional update; a
 * loser of a race gets `WP_BID_TOO_LOW` and the listing refetches, so the minimum shown here
 * is the new one by the time the message does. The first bid may be the starting bid itself;
 * later ones must clear the current bid by the increment.
 */
export function BidModal({ listing: L, onClose }: { listing: WpListing; onClose: () => void }) {
  const t = useTranslations("wigglypop")
  const current = L.currentBid ?? L.price
  const step = L.minIncrement ?? 1
  const hasBids = (L.bids ?? 0) > 0
  const min = hasBids ? current + step : current

  const [amount, setAmount] = useState(min)
  const { data: balance } = useBalance()
  const { data: config } = useConfig()
  const placeBid = usePlaceBid()

  const left = L.endsAt ? countdown(L.endsAt, t("status.auctionEnded")) : null
  const low = amount < min
  // A won bid is charged with the protection fee, so the wallet is measured against the total.
  const total = amount + (config ? protection(amount, config.feeRate) : 0)
  const short = balance !== undefined && total > balance

  return (
    <Modal label={t("modal.bid.title")} onClose={onClose}>
      <ModalHead title={t("modal.bid.title")} onClose={onClose} />
      <div className="wp-dlg-body">
        <ListingLrow listing={L} />
        <span className="wp-muted" style={{ fontWeight: 600 }}>
          {hasBids ? t("modal.bid.leadCurrent", { amount: fmt(current) }) : t("modal.bid.leadStart", { amount: fmt(current) })}
          {left && !left.over ? ` · ${t("modal.bid.endsIn", { left: left.text })}` : ""}
        </span>

        <AmountField label={t("modal.bid.yourBid")} value={amount} onChange={setAmount} step={step} />

        {low && amount > 0 && (
          <div className="wp-verdict wp-low" role="alert">
            <Icon name="alert" size={15} />
            <span className="wp-grow">{t("modal.bid.minError", { min: fmt(min) })}</span>
            <Button variant="neutral" size="sm" onClick={() => setAmount(min)}>
              {t("modal.bid.useMin", { min: fmt(min) })}
            </Button>
          </div>
        )}

        <div className="wp-wline">
          <span>{t("modal.bid.wallet", { amount: balance === undefined ? "—" : `₽${fmt(balance)}` })}</span>
          {balance !== undefined && (
            <span className={short ? "wp-txt-bad" : "wp-muted"}>
              {short ? t("modal.bid.missing", { amount: fmt(total - balance) }) : t("modal.bid.remaining", { amount: fmt(balance - total) })}
            </span>
          )}
        </div>

        {short && (
          <div className="wp-note wp-bad" role="alert">
            <Icon name="alert" size={18} className="wp-i" />
            <span>
              {t("modal.bid.shortBody")}{" "}
              <Link href="/smartrotom/starbank" className="underline">
                {t("buy.goStarbank")}
              </Link>
            </span>
          </div>
        )}

        <div className="wp-note">
          <Icon name="info" size={18} className="wp-i" />
          <span>
            <b>{t("modal.bid.noHold")}</b>{" "}
            {t("modal.bid.hint", { min: fmt(min), total: fmt(total) })}
          </span>
        </div>

        {placeBid.isError && (
          <div className="wp-verdict wp-low" role="alert">
            <Icon name="alert" size={15} />
            {t(wpErrorKey(placeBid.error))}
          </div>
        )}
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button
          variant="accent"
          loading={placeBid.isPending}
          disabled={!amount || low || short}
          onClick={() => placeBid.mutate({ listingId: L.id, amount }, { onSuccess: onClose })}
        >
          <Icon name="gavel" size={16} />
          {short ? t("common.insufficientBalance") : t("modal.bid.confirmButton", { amount: fmt(amount) })}
        </Button>
      </div>
    </Modal>
  )
}
