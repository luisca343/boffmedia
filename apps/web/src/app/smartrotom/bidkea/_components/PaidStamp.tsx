"use client"

import { useTranslations } from "next-intl"
import type { BidkeaCheckoutResult } from "../_hooks/apiTypes"
import { fmtMoney } from "../_utils/money"
import { BTN, BTN_PRI, LG } from "./classes"

export interface PaidStampProps {
  result: BidkeaCheckoutResult
  onRecogida: () => void
  onKeepLooking: () => void
}

/**
 * The paid receipt inside the cesta sheet: «Pagado», the order code, where the pieces wait and the
 * new balance (RF-25). By the time it shows, useCheckout has emptied the cesta and refetched the
 * balance and the Recogida list.
 */
export function PaidStamp({ result, onRecogida, onKeepLooking }: PaidStampProps) {
  const t = useTranslations("bidkea.pagado")
  const count = result.lines.reduce((sum, line) => sum + line.qty, 0)
  return (
    <div role="status" className="flex flex-col items-start gap-3 px-5 py-7 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:px-4 [@media(max-height:520px)]:py-3.5">
      <span className="-rotate-3 border-2 border-current px-2 py-0.5 text-xs font-extrabold uppercase tracking-[.06em] text-bk-ok">{t("stamp")}</span>
      <h2 className="font-bk text-2xl font-extrabold leading-[1.1]">{t("order", { code: result.orderCode })}</h2>
      <p>{t("body", { count })}</p>
      <p className="text-bk-dim">{t("balance", { amount: fmtMoney(result.balanceAfter) })}</p>
      <button type="button" className={`${BTN_PRI} ${LG} w-full`} onClick={onRecogida}>
        {t("goRecogida")}
      </button>
      <button type="button" className={`${BTN} w-full`} onClick={onKeepLooking}>
        {t("keepLooking")}
      </button>
    </div>
  )
}
