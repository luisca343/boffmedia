"use client"

import { useTranslations } from "next-intl"
import { MAX_QTY } from "../_utils/cesta"
import { BkIcon } from "./BkIcon"

export interface QtyStepperProps {
  value: number
  onChange: (next: number) => void
  /** The piece's name: the group reads «Cantidad de NAME». Without it, plain «Cantidad». */
  name?: string
  /** The cesta row's small stepper; the panel uses the full-height one. */
  small?: boolean
  disabled?: boolean
}

const STEP =
  "flex h-full items-center justify-center hover:bg-bk-board disabled:cursor-not-allowed disabled:opacity-35 " +
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-bk-ink"

/** Quantity 1..99 with «Una menos» / «Una más» and a live output. */
export function QtyStepper({ value, onChange, name, small = false, disabled = false }: QtyStepperProps) {
  const t = useTranslations("bidkea.qty")
  const qty = Math.min(MAX_QTY, Math.max(1, value))
  const button = small ? "w-7 bkq-phone:w-9" : "w-10"
  return (
    <div
      role="group"
      aria-label={name ? t("labelFor", { name }) : t("label")}
      className={`inline-flex flex-none items-center rounded-[3px] border-2 border-bk-ink ${small ? "h-8 bkq-phone:h-10" : "h-12 bkq-short:h-10"}`}
    >
      <button type="button" className={`${STEP} ${button}`} onClick={() => onChange(qty - 1)} disabled={disabled || qty <= 1} aria-label={t("less")}>
        <BkIcon name="minus" />
      </button>
      <output aria-live="polite" className="min-w-[26px] text-center font-extrabold">
        {qty}
      </output>
      <button type="button" className={`${STEP} ${button}`} onClick={() => onChange(qty + 1)} disabled={disabled || qty >= MAX_QTY} aria-label={t("more")}>
        <BkIcon name="plus" />
      </button>
    </div>
  )
}
