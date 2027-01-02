"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { GjAsk } from "@/app/smartrotom/garaje/_components/ui"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import type { Market } from "../_hooks/useMarket"
import { commission, readPrice } from "../_utils/market"
import { Line } from "./Card"

/** The two ways to part with a vehicle: an advert for other players, or the city, which pays at once and for good. */
export function SellPanel({ model, stored, market, onAdverts }: { model: string; stored: boolean; market: Market; onAdverts: () => void }) {
  const t = useTranslations("movil.sell")
  const { money } = useDealerFormat()
  const id = React.useId()
  const [text, setText] = React.useState("")
  const [listed, setListed] = React.useState(false)
  const { board, busy, offer, send } = market
  const price = readPrice(text)

  if (!board) return market.notice ? null : <p role="status" className="mb-block">{t("reading")}</p>
  const held = board.custody !== undefined && board.custody !== "WARNING"
  if (held || (!board.sales && !board.buyback)) return <p className="mb-block">{held ? t("held") : t("closed")}</p>
  return (
    <>
      <div className="mb-body">
        {board.sales ? (
          <section className="mb-block">
            <h3>{t("advertTitle")}</h3>
            <p>{t("advertBody")}</p>
            {listed && market.notice === "ok" ? (
              <GpButton tone="outline" wide onClick={onAdverts}>
                {t("toAdverts")}
              </GpButton>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (price === null) return
                  setListed(true)
                  send("marketList", { value: String(price) })
                }}
              >
                <label htmlFor={id}>{t("price")}</label>
                <input id={id} className="gj-input" inputMode="numeric" autoComplete="off" maxLength={15} value={text} disabled={busy || !stored} onChange={(e) => setText(e.target.value)} />
                {price !== null ? (
                  <>
                    <Line label={t("fee")}>{money(commission(price))}</Line>
                    <Line label={t("net")} strong>
                      {money(price - commission(price))}
                    </Line>
                  </>
                ) : null}
                <GpButton type="submit" wide loading={busy} disabled={price === null || !stored}>
                  {t("publish")}
                </GpButton>
                {stored ? null : <p>{t("storeFirst")}</p>}
              </form>
            )}
          </section>
        ) : null}
        {board.buyback && !offer ? (
          <section className="mb-block">
            <h3>{t("cityTitle")}</h3>
            <p>{t("cityBody")}</p>
            <GpButton tone="outline" wide loading={busy} onClick={() => send("marketQuote")}>
              {t("askCity")}
            </GpButton>
          </section>
        ) : null}
      </div>
      {offer ? (
        <GjAsk
          key={offer.ticket}
          question={t("cityOffer", { amount: money(offer.amount), model })}
          confirm={t("acceptCity", { amount: money(offer.amount) })}
          back={t("keep")}
          danger
          busy={busy}
          onBack={market.dropOffer}
          onConfirm={() => send("marketRetire", { ticket: offer.ticket })}
        />
      ) : null}
    </>
  )
}
