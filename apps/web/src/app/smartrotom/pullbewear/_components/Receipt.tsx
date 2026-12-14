"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import type { PbTicket } from "../_types"
import { useCatalogue } from "../_hooks/queries"
import { setsOf } from "../_utils/sets"
import { fmtMoney } from "../_utils/shop"

/**
 * The paper ticket after a payment. The number is the StarBank transaction, the bars are only a
 * flourish: drawn, never scannable, hidden from assistive tech.
 */
export function Receipt({ ticket, onNavigate }: { ticket: PbTicket; onNavigate: () => void }) {
  const t = useTranslations("pullbewear.receipt")
  const ts = useTranslations("pullbewear.sets")
  const catalogue = useCatalogue()
  const setNames = new Map(setsOf(catalogue.data).map((x) => [x.id, x.name]))
  const giftCount = ticket.lines.filter((l) => l.giftTo).length
  const ownCount = ticket.lines.length - giftCount
  const savings = (ticket.sets ?? []).filter((x) => x.saved > 0)
  return (
    <>
      <div className="pb-sheet-s" style={{ paddingTop: 16 }}>
        <div className="pb-ticket">
          <h3>{t("title")}</h3>
          <div className="pb-sumrow">
            <span>{t("ticket", { number: ticket.ticketNumber })}</span>
          </div>
          <hr />
          {ticket.lines.map((l) => (
            <div key={l.garmentId} className="pb-sumrow">
              <span>
                {l.name}
                {l.giftTo ? ` → ${l.giftToName ?? t("giftToFallback")}` : ""}
              </span>
              <b>{fmtMoney(l.pricePaid)}</b>
            </div>
          ))}
          {savings.map((x) => (
            <div key={x.setId} className="pb-sumrow">
              <span>{ts("receipt.setPrice", { name: setNames.get(x.setId) ?? x.setId })}</span>
              <b>{fmtMoney(x.saved)}</b>
            </div>
          ))}
          <hr />
          <div className="pb-sumrow">
            <span>{t("total")}</span>
            <b>{fmtMoney(ticket.total)}</b>
          </div>
          <div className="pb-sumrow">
            <span>{t("balanceAfter")}</span>
            <b>{fmtMoney(ticket.balanceAfter)}</b>
          </div>
          <hr />
          <div className="pb-bars" aria-hidden="true" />
        </div>
        <p role="status">
          {ownCount > 0 ? t("waiting", { count: ownCount }) : null}
          {ownCount > 0 && giftCount > 0 ? " " : null}
          {giftCount > 0 ? t("waitingGift", { count: giftCount }) : null}
        </p>
      </div>
      <div className="pb-sheet-f">
        <div className="pb-row">
          <Link href="/smartrotom/pullbewear/armario" className="pb-btn" style={{ flex: 1 }} onClick={onNavigate}>
            {t("toArmario")}
          </Link>
          <Link href="/smartrotom/pullbewear/recogida" className="pb-btn pri" style={{ flex: 1 }} onClick={onNavigate}>
            {t("toRecogida")}
          </Link>
        </div>
      </div>
    </>
  )
}
