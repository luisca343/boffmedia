"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import type { PayRefusal } from "../_hooks/useCheckout"
import type { BuyReason } from "../_utils/buyReasons"
import { remainingAfter, shortBy } from "../_utils/cesta"
import { fmtMoney } from "../_utils/money"
import { BkIcon } from "./BkIcon"
import { BTN, BTN_PRI, LG } from "./classes"

export interface PayFooterProps {
  total: number
  /** Main StarBank balance: undefined while loading, null without an account or session. */
  balance: number | null | undefined
  /** Why paying is blocked (offline, signed out, unlinked, no account), from buyReasons. */
  reason: BuyReason | null
  paying: boolean
  refusal: PayRefusal | null
  /**
   * A payment whose outcome is still unknown: its total, whether it is this very basket, and whether
   * Pagar must name its total (another basket, or this one at a total that is not the live one):
   * «Confirmar el pago de …» (review W3, W-M2).
   */
  unconfirmed: { total: number; sameBasket: boolean; confirm: boolean } | null
  /** Name of a line the server withdrew, for «NAME ya no está a la venta». */
  withdrawnName: string | null
  onPay: () => void
}

function Why({ children, alert = false }: { children: ReactNode; alert?: boolean }) {
  return (
    <span role={alert ? "alert" : undefined} className="flex items-center gap-1.5 text-xs font-semibold text-bk-redink">
      <BkIcon name="warn" className="!h-4 !w-4" />
      {children}
    </span>
  )
}

/**
 * The cesta footer: Total, «Tu saldo en StarBank», then either «Te quedará» and «Pagar total», or,
 * short of balance, «Te faltan …» and «Abrir StarBank» (nothing is sent). A blocked reason or a
 * server refusal says why in one line; «Un solo cobro» closes it (RF-22, RF-23, RF-26). While a
 * payment's outcome is unknown the short-balance gate is off (that payment may already have taken
 * the money) and the copy never claims nothing was charged (RF-27).
 */
export function PayFooter({ total, balance, reason, paying, refusal, unconfirmed, withdrawnName, onPay }: PayFooterProps) {
  const t = useTranslations("bidkea.cesta")
  const tErr = useTranslations("bidkea.errors")
  const tReasons = useTranslations("bidkea.buy.reasons")

  const known = typeof balance === "number"
  const missing = shortBy(total, balance)
  const short = !unconfirmed && !reason && known && (missing ?? 0) > 0
  const left = unconfirmed ? null : remainingAfter(total, balance)
  const previous = unconfirmed?.confirm ? unconfirmed : null

  let refusalText: string | null = null
  if (refusal?.kind === "unavailable")
    refusalText = withdrawnName ? tErr(refusal.why === "gone" ? "unavailable" : `edition.${refusal.why}`, { name: withdrawnName }) : tErr("failed")
  else if (refusal?.kind === "noAccount") refusalText = tErr("noAccount")
  else if (refusal?.kind === "noSession") refusalText = tErr("noSession")
  else if (refusal?.kind === "failed") refusalText = tErr("failed")
  else if (refusal?.kind === "priceChanged") refusalText = tErr("priceChanged", { total: fmtMoney(total) })
  else if (refusal?.kind === "previousRefused") refusalText = tErr("previousRefused")
  else if (refusal?.kind === "unknown") refusalText = tErr("unknown")
  else if (refusal?.kind === "changed") refusalText = tErr("changed")
  else if (refusal?.kind === "conflict") refusalText = tErr("conflict")
  // A short-balance refusal is the «Te faltan» line below once the balance has refetched.
  else if (refusal?.kind === "short" && !short) refusalText = tErr("failed")
  // Nothing new to say: a stored payment of unknown outcome still says so, after a reload too.
  let pendingText: string | null = null
  if (!refusalText && previous)
    pendingText = t(previous.sameBasket ? "unconfirmedTotal" : "previous", { total: fmtMoney(previous.total) })
  else if (!refusalText && unconfirmed) pendingText = tErr("unknown")

  return (
    <div className="flex flex-none flex-col gap-1.5 border-t-2 border-bk-ink px-4 py-3 [@media(max-height:520px)]:gap-[3px] [@media(max-height:520px)]:px-3 [@media(max-height:520px)]:py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span>{t("total")}</span>
        <b className="text-2xl font-extrabold">{fmtMoney(total)}</b>
      </div>
      {reason === null ? (
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-bk-dim">{t("balance")}</span>
          <span>{known ? fmtMoney(balance) : "—"}</span>
        </div>
      ) : null}

      {short ? (
        <>
          <Why alert>{t("short", { amount: fmtMoney(missing ?? 0) })}</Why>
          <Link href="/smartrotom/starbank" className={`${BTN} ${LG} w-full`}>
            {t("openBank")}
          </Link>
        </>
      ) : (
        <>
          {reason === null && left !== null ? (
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-bk-dim">{t("remaining")}</span>
              <span>{fmtMoney(left)}</span>
            </div>
          ) : null}
          <button
            type="button"
            className={`${BTN_PRI} ${LG} w-full [@media(max-height:520px)]:!h-10`}
            onClick={onPay}
            disabled={paying || reason !== null || !known || (!previous && refusal?.kind === "unavailable")}
            aria-busy={paying || undefined}
          >
            {paying ? (
              <>
                <span aria-hidden="true" className="h-4 w-4 animate-bk-rot rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
                {t("paying")}
              </>
            ) : previous ? (
              t("confirmPrevious", { total: fmtMoney(previous.total) })
            ) : (
              t("pay", { total: fmtMoney(total) })
            )}
          </button>
        </>
      )}

      {reason ? <Why>{tReasons(reason)}</Why> : null}
      {refusalText ? <Why alert>{refusalText}</Why> : null}
      {pendingText ? <Why>{pendingText}</Why> : null}
      <span className="text-xs text-bk-dim">{t("note")}</span>
    </div>
  )
}
