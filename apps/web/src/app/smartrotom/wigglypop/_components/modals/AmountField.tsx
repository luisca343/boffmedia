"use client"

import { useTranslations } from "next-intl"
import type { WpListing } from "../../_types/market.types"
import { ListingWall } from "../ListingCard"
import { Icon } from "../ui"

const CAP = 9_999_999

/** What the dialog is about: the listing wall, its name and one line under it. */
export function ListingLrow({ listing: L }: { listing: WpListing }) {
  const t = useTranslations("wigglypop")
  const mon = L.mons[0]
  return (
    <div className="wp-lrow">
      <ListingWall listing={L} className="wp-thumb" />
      <div className="wp-col wp-grow" style={{ gap: 0 }}>
        <b className="wp-trunc">{mon?.name ?? L.items[0]?.name ?? L.title}</b>
        <span className="wp-muted wp-trunc" style={{ fontSize: 12.5 }}>
          {mon ? t("common.levelIvPercent", { level: mon.level, pct: mon.ivPct }) : (L.items[0]?.category ?? "")}
          {" · "}
          {L.seller.username}
        </span>
      </div>
    </div>
  )
}

/**
 * The amount control of the bid, offer and counter-offer dialogs: a typed money input with a
 * stepper on each side. Typing is digits only (7 max); the stepper moves by `step` and stays
 * inside `[0, max]`. The dialog, not this control, decides what a valid amount is.
 */
export function AmountField({
  label,
  value,
  onChange,
  step,
  max = CAP,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  step: number
  max?: number
}) {
  const t = useTranslations("wigglypop")
  return (
    <div className="wp-field">
      <span className="wp-lab">{label}</span>
      <div className="wp-row">
        <button
          type="button"
          className="wp-ibtn wp-line"
          aria-label={t("modal.amount.decAria", { step })}
          onClick={() => onChange(Math.max(0, value - step))}
        >
          <Icon name="minus" size={16} />
        </button>
        <label className="wp-money-inp wp-grow">
          <span className="wp-rub">₽</span>
          <input
            inputMode="numeric"
            aria-label={label}
            value={value || ""}
            placeholder="0"
            onChange={(e) => onChange(Math.min(max, parseInt(e.target.value.replace(/\D/g, "").slice(0, 7), 10) || 0))}
          />
        </label>
        <button
          type="button"
          className="wp-ibtn wp-line"
          aria-label={t("modal.amount.incAria", { step })}
          onClick={() => onChange(Math.min(max, value + step))}
        >
          <Icon name="plus" size={16} />
        </button>
      </div>
    </div>
  )
}
