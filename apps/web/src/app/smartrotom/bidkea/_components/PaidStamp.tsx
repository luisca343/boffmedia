"use client"

import { useTranslations } from "next-intl"
import type { BidkeaCheckoutResult } from "../_hooks/apiTypes"
import { fmtMoney } from "../_utils/money"
import { BTN, BTN_PRI, LG, MONO } from "./classes"

export interface PaidStampProps {
  result: BidkeaCheckoutResult
  onRecogida: () => void
  onKeepLooking: () => void
}

/** Lines the receipt lists at in-game height before «y N más». */
const SHORT_LINES = 3

/**
 * The paid receipt inside the cesta sheet: «Pagado», the order code and what it holds (name × qty),
 * where the pieces wait, what was charged and the new balance (RF-25). By the time it shows,
 * useCheckout has emptied the cesta and refetched the balance and the Recogida list. The sheet is
 * portaled outside the `bk` container, so in-game height is read off the viewport, as below.
 */
export function PaidStamp({ result, onRecogida, onKeepLooking }: PaidStampProps) {
  const t = useTranslations("bidkea.pagado")
  const tQty = useTranslations("bidkea.recogida")
  const count = result.lines.reduce((sum, line) => sum + line.qty, 0)
  return (
    <div role="status" className="flex flex-col items-start gap-3 px-5 py-7 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:px-4 [@media(max-height:520px)]:py-3.5">
      <span className="-rotate-3 border-2 border-current px-2 py-0.5 text-xs font-extrabold uppercase tracking-[.06em] text-bk-ok">{t("stamp")}</span>
      <h2 className="font-bk text-2xl font-extrabold leading-[1.1]">{t("order", { code: result.orderCode })}</h2>
      <ul aria-label={t("lines")} className="-mt-1 flex flex-col gap-0.5 [@media(max-height:520px)]:mt-0">
        {result.lines.map((line, index) => (
          <li
            key={line.slug}
            className={`font-bk-mono text-[13px] font-medium ${index >= SHORT_LINES ? "[@media(max-height:520px)]:hidden" : ""}`}
          >
            {line.name} <span className="text-bk-dim">{tQty("qty", { count: line.qty })}</span>
          </li>
        ))}
        {result.lines.length > SHORT_LINES ? (
          <li className={`${MONO} hidden [@media(max-height:520px)]:block`}>{t("more", { count: result.lines.length - SHORT_LINES })}</li>
        ) : null}
      </ul>
      <p>{t("body", { count })}</p>
      <div className="flex flex-col gap-0.5">
        <b className="font-extrabold">{t("charged", { amount: fmtMoney(result.total) })}</b>
        <span className="text-bk-dim">{t("balance", { amount: fmtMoney(result.balanceAfter) })}</span>
      </div>
      <button type="button" className={`${BTN_PRI} ${LG} w-full`} onClick={onRecogida}>
        {t("goRecogida")}
      </button>
      <button type="button" className={`${BTN} w-full`} onClick={onKeepLooking}>
        {t("keepLooking")}
      </button>
    </div>
  )
}
