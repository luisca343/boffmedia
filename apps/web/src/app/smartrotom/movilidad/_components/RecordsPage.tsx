"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { modelName, type Plan, type PlanPoint } from "@/components/smartrotom/vial"
import type { Dealer } from "@/app/smartrotom/garaje/_hooks/useDealer"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import type { PublishedPlace } from "../_utils/published"
import { MbIcon } from "./icons"
import { OrderDetail } from "./OrderDetail"
import { SidePhoto } from "./Photo"

/** How many orders the server sends at a time. */
const PAGE = 12
const BOX = { width: 170, height: 64, scale: 0.3 }

/** What the player has paid and got back, each order with its receipt, and every model they have driven. */
export function RecordsPage({ dealer, history, plan, player, night, initialOrder, onRoute, onBack }: { dealer: Dealer; history: readonly string[]; plan: Plan | null; player: PlanPoint | null; night: boolean; initialOrder?: string; onRoute: (place: PublishedPlace) => void; onBack: () => void }) {
  const t = useTranslations("movil.records")
  const td = useTranslations("garaje.dealer")
  const th = useTranslations("garaje.history")
  const { money, date } = useDealerFormat()
  const id = React.useId()
  const [open, setOpen] = React.useState(initialOrder ?? "")
  const { frame, offset, request, busy, notice } = dealer
  const orders = frame?.orders ?? []
  return (
    <main className="mb-page">
      <div>
        <header>
          <button type="button" aria-label={t("back")} onClick={onBack}>
            <MbIcon name="back" />
          </button>
          <h2>{t("title")}</h2>
        </header>
        {notice ? (
          <div role="status" className="gj-said">
            <p>{notice}</p>
            <button type="button" className="gj-link" onClick={() => void request(offset)}>
              {td("refresh")}
            </button>
          </div>
        ) : null}
        <section>
          <h3>{t("payments")}</h3>
          {orders.length === 0 ? <p className="mb-quiet">{t("noPayments")}</p> : null}
          {orders.map((o) => (
            <div key={o.ref} className="mb-order">
              <button type="button" aria-expanded={open === o.ref} aria-controls={`${id}-${o.ref}`} onClick={() => setOpen(open === o.ref ? "" : o.ref)}>
                <span className="mb-when">{date(o.created)}</span>
                <span>
                  <b>{o.name}</b>
                  <small>{[td(`op${o.kind ?? "PURCHASE"}`), o.plate ?? o.label].filter(Boolean).join(" · ")}</small>
                </span>
                <span>{o.status}</span>
                <span className="mb-sum">{money(o.amount)}</span>
                <MbIcon name="next" />
              </button>
              {open === o.ref ? (
                <div id={`${id}-${o.ref}`}>
                  <OrderDetail order={o} dealer={dealer} plan={plan} player={player} night={night} onRoute={onRoute} />
                </div>
              ) : null}
            </div>
          ))}
          {offset > 0 || frame?.more ? (
            <footer>
              {offset > 0 ? (
                <button type="button" className="mb-link" disabled={busy} onClick={() => void request(offset - PAGE)}>
                  {td("previous")}
                </button>
              ) : null}
              {frame?.more ? (
                <button type="button" className="mb-link" disabled={busy} onClick={() => void request(offset + PAGE)}>
                  {td("next")}
                </button>
              ) : null}
            </footer>
          ) : null}
        </section>
        <section>
          <h3>{t("driven")}</h3>
          <p className="mb-quiet">{history.length > 0 ? th("lead") : th("empty")}</p>
          <ul className="mb-driven">
            {history.map((model, i) => (
              <li key={`${model}-${i}`}>
                <span>
                  <SidePhoto model={model} box={BOX} />
                </span>
                <b>{modelName(model).name}</b>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
