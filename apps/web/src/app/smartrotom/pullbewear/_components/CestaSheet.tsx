"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useApiError } from "@/hooks/useApiError"
import { apiErrorCodeFrom } from "@/services/boffAPI"
import { toast } from "@/components/smartrotom/behavior/toast"
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit"
import { useAccount, useBalance, useCatalogue, useCheckout, useQuote } from "../_hooks/queries"
import { useBasketStore } from "../_stores/basketStore"
import { giftKey, giftMarks, lineCount, lineMarks, payableGifts, payableLines } from "../_utils/basket"
import { setsOf } from "../_utils/sets"
import { fmtMoney } from "../_utils/shop"
import { GarmentStill } from "./GarmentCard"
import { Receipt } from "./Receipt"
import { EmptyState } from "./states"
import { PbIcon } from "./ui/PbIcon"

/** Server refusals the sheet explains in the server's own words (via the error catalogue). */
const EXPLAINED = new Set(["PB_ALREADY_OWNED", "PB_QUOTE_CHANGED", "PB_GIFT_INVALID", "BANK_INSUFFICIENT_FUNDS_PURCHASE"])

/**
 * The Cesta: a sheet over the shop. Lines, prices and ownership are the server's quote; the sheet
 * only draws it. Money rules live here: Pagar is one guarded call, off while a call is in flight,
 * offline, unlinked, short of balance or while the quote is stale, and a failed payment keeps the
 * basket AND its key so «Reintentar» can never charge twice.
 */
export function CestaSheet() {
  const t = useTranslations("pullbewear")
  const apiError = useApiError()
  const account = useAccount()
  const basket = useBasketStore((s) => s.basket)
  const receipt = useBasketStore((s) => s.receipt)
  const remove = useBasketStore((s) => s.remove)
  const removeGift = useBasketStore((s) => s.removeGift)
  const openGift = useBasketStore((s) => s.openGift)
  const applyQuote = useBasketStore((s) => s.applyQuote)
  const rekey = useBasketStore((s) => s.rekey)
  const closeCesta = useBasketStore((s) => s.closeCesta)
  const catalogue = useCatalogue()
  const balanceQuery = useBalance()
  const quote = useQuote(basket.lines, basket.gifts, !receipt)
  const checkout = useCheckout()
  const [failure, setFailure] = useState<{ message: string } | null>(null)

  const closeRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeRef.current?.focus()
    return () => {
      const opener = openerRef.current
      if (opener && opener.isConnected) opener.focus()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCesta()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [closeCesta])

  // Lines the player already owns leave the basket the moment the server says so.
  const quoteData = quote.data
  useEffect(() => {
    if (!quoteData || quote.isPlaceholderData) return
    const removed = applyQuote(quoteData)
    if (removed.length > 0) toast(t("cesta.line.removedOwned"), "info", 4200)
  }, [quoteData, quote.isPlaceholderData, applyQuote, t])

  const garments = useMemo(() => new Map((catalogue.data?.garments ?? []).map((g) => [g.id, g])), [catalogue.data])
  const marks = lineMarks(quoteData)
  const setNames = new Map(setsOf(catalogue.data).map((x) => [x.id, x.name]))
  const savings = (quoteData?.sets ?? []).filter((x) => x.saved > 0)
  const gMarks = giftMarks(quoteData)
  const quoted = (id: string, to?: string) => quoteData?.lines.find((l) => l.garmentId === id && l.giftTo === to)
  const priceOf = (id: string, to?: string) => quoted(id, to)?.price ?? garments.get(id)?.price ?? 0

  const listOf = (id: string, to?: string) => quoted(id, to)?.listPrice ?? 0
  const total = quoteData?.total ?? 0
  const balance = quoteData?.balance ?? balanceQuery.data
  const left = balance != null ? balance - total : null
  const short = balance != null && total > balance
  const lines = payableLines(basket, quoteData)
  const gifts = payableGifts(basket, quoteData)
  const count = lineCount(basket)
  const loadingQuote = account.state === "ready" && count > 0 && !quoteData && !quote.isError
  const stale = quote.isFetching || quote.isPlaceholderData

  const { submit, isPending } = useGuardedSubmit(
    async () => {
      setFailure(null)
      await checkout.mutateAsync({ lines, gifts, basketKey: basket.key, expectedTotal: total })
    },
    {
      onError: (error) => {
        const code = apiErrorCodeFrom(error)
        // The same key must never ride with different lines: the server refuses it, so start a new one.
        if (code === "BANK_IDEMPOTENCY_CONFLICT") rekey()
        setFailure({ message: code && EXPLAINED.has(code) ? apiError(error) : t("cesta.failed.title") })
      },
    },
  )

  const blocker =
    account.offline ? t("cesta.offline")
    : account.state === "signedOut" ? t("cesta.signedOut")
    : account.state === "unlinked" ? t("cesta.unlinked")
    : null

  const canPay = !blocker && !isPending && !short && lines.length + gifts.length > 0 && quoteData != null && !stale
  const title = receipt ? t("receipt.title") : t("cesta.title")

  return (
    <div className="pb-over">
      <button type="button" className="pb-scrim" onClick={closeCesta} aria-label={t("cesta.close")} tabIndex={-1} />
      <div className="pb-sheet" role="dialog" aria-label={title}>
        <div className="pb-sheet-h">
          <h2 className="pb-h2">{title}</h2>
          <span className="pb-sp" />
          <button ref={closeRef} type="button" className="pb-ib" onClick={closeCesta} aria-label={t("cesta.close")}>
            <PbIcon name="close" />
          </button>
        </div>

        {receipt ? (
          <Receipt ticket={receipt} onNavigate={closeCesta} />
        ) : count === 0 ? (
          <div className="pb-sheet-s">
            <EmptyState title={t("cesta.empty.title")} text={t("cesta.empty.text")}>
              <button type="button" className="pb-btn pri" onClick={closeCesta}>
                {t("cesta.empty.cta")}
              </button>
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="pb-sheet-s">
              <ul className="pb-list">
                {basket.lines.map((id) => {
                  const garment = garments.get(id)
                  const status = marks[id]
                  const gone = status === "ended" || status === "unknown"
                  const name = garment?.name ?? id
                  return (
                    <li key={id} className="pb-li" style={{ alignItems: "flex-start" }}>
                      <span className="pb-thumb">{garment ? <GarmentStill garment={garment} /> : null}</span>
                      <div className="pb-li-t">
                        <b>{name}</b>
                        {garment ? <small>{t(`tienda.slots.${garment.slot}`)}</small> : null}
                        {gone ? <span className="pb-why">{t("cesta.line.gone")}</span> : null}
                        {!gone && account.state === "ready" ? (
                          <button type="button" className="pb-link" onClick={() => openGift(id, { fromOwn: true })}>
                            <PbIcon name="gift" />
                            {t("gift.line.gift")}
                          </button>
                        ) : null}
                      </div>
                      <span className="pb-li-p">
                        <b style={{ fontFamily: "var(--pb-fm)", textDecoration: gone ? "line-through" : undefined }}>{fmtMoney(priceOf(id))}</b>
                        {!gone && listOf(id) > priceOf(id) ? (
                          <s className="pb-was">
                            <span className="pb-vh">{t("sets.cesta.was")} </span>
                            {fmtMoney(listOf(id))}
                          </s>
                        ) : null}
                      </span>
                      <button type="button" className="pb-ib sm" onClick={() => remove(id)} aria-label={t("cesta.line.remove", { name })}>
                        <PbIcon name="trash" />
                      </button>
                    </li>
                  )
                })}
                {basket.gifts.map((gift) => {
                  const garment = garments.get(gift.garmentId)
                  const status = gMarks[giftKey(gift.garmentId, gift.to)]
                  const gone = status === "ended" || status === "unknown" || status === "invalid"
                  const theyOwn = status === "owned"
                  const name = garment?.name ?? gift.garmentId
                  const off = gone || theyOwn
                  return (
                    <li key={giftKey(gift.garmentId, gift.to)} className="pb-li" style={{ alignItems: "flex-start" }}>
                      <span className="pb-thumb">{garment ? <GarmentStill garment={garment} /> : null}</span>
                      <div className="pb-li-t">
                        <b>{name}</b>
                        {garment ? <small>{t(`tienda.slots.${garment.slot}`)}</small> : null}
                        <div className="pb-gift">
                          <span>
                            <b style={{ fontWeight: 700 }}>{t("gift.line.for", { name: gift.name })}</b>
                            {gift.note ? <> · «{gift.note}»</> : null}
                          </span>
                          {theyOwn ? <span className="pb-why">{t("gift.line.theyOwn", { name: gift.name })}</span> : null}
                          {gone ? <span className="pb-why">{t("gift.line.invalid")}</span> : null}
                          <span className="pb-row">
                            <button type="button" className="pb-link" onClick={() => openGift(gift.garmentId, { editing: gift })}>
                              {t("gift.line.change")}
                            </button>
                            <button type="button" className="pb-link" onClick={() => removeGift(gift.garmentId, gift.to)}>
                              {t("gift.line.remove")}
                            </button>
                          </span>
                        </div>
                      </div>
                      <span className="pb-li-p">
                        <b style={{ fontFamily: "var(--pb-fm)", textDecoration: off ? "line-through" : undefined }}>{fmtMoney(priceOf(gift.garmentId, gift.to))}</b>
                      </span>
                      <button
                        type="button"
                        className="pb-ib sm"
                        onClick={() => removeGift(gift.garmentId, gift.to)}
                        aria-label={t("gift.line.removeLine", { name, to: gift.name })}
                      >
                        <PbIcon name="trash" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
            <div className="pb-sheet-f">
              {savings.map((x) => (
                <div key={x.setId} className="pb-sumrow">
                  <span>{t("sets.cesta.setPrice", { name: setNames.get(x.setId) ?? x.setId })}</span>
                  <b>{fmtMoney(x.saved)}</b>
                </div>
              ))}
              {balance != null ? (
                <div className="pb-sumrow">
                  <span>{t("cesta.balance")}</span>
                  <b>{fmtMoney(balance)}</b>
                </div>
              ) : null}
              {left != null && !short ? (
                <div className="pb-sumrow">
                  <span>{t("cesta.left")}</span>
                  <b>{fmtMoney(left)}</b>
                </div>
              ) : null}
              <div className="pb-sumrow big">
                <span>{t("cesta.total")}</span>
                <b>{quoteData ? fmtMoney(total) : "—"}</b>
              </div>
              {short ? (
                <span className="pb-why" role="alert">
                  {t("cesta.short", { amount: fmtMoney(total - (balance ?? 0)) })}{" "}
                  <Link href="/smartrotom/starbank" className="pb-link">
                    {t("cesta.topUp")}
                  </Link>
                </span>
              ) : null}
              {blocker ? (
                <span className="pb-why" role="status">
                  {blocker}
                </span>
              ) : null}
              {loadingQuote ? <span className="pb-dim" role="status" style={{ fontSize: 13 }}>{t("cesta.calculating")}</span> : null}
              {quote.isError && !blocker ? (
                <span className="pb-why" role="alert">
                  {t("cesta.quoteFailed")}
                </span>
              ) : null}
              {failure ? (
                <span className="pb-why" role="alert">
                  {failure.message}
                </span>
              ) : null}
              <button type="button" className="pb-btn pri" onClick={() => void submit()} disabled={!canPay}>
                {isPending ? <i className="pb-spinr" aria-hidden="true" /> : null}
                {isPending ? t("cesta.paying") : failure ? t("cesta.failed.retry") : `${t("cesta.pay")} ${quoteData ? fmtMoney(total) : ""}`.trim()}
              </button>
              <span className="pb-dim" style={{ fontSize: 12 }}>
                {t("cesta.foot")}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
