"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { RoadMap, type Plan, type PlanPoint } from "@/components/smartrotom/vial"
import { GjAsk } from "@/app/smartrotom/garaje/_components/ui"
import type { Dealer, Order } from "@/app/smartrotom/garaje/_hooks/useDealer"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { useDistance } from "@/app/smartrotom/garaje/_hooks/useDistance"
import { useMapLabels } from "@/app/smartrotom/garaje/_hooks/useMapLabels"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import { publishedBeside, type PublishedPlace } from "../_utils/published"
import { Line } from "./Card"

const ROOM = { top: 36, right: 60, bottom: 30, left: 32 }

/** The receipt of one order and, while the vehicle waits, where to pick it up and how to get the money back. */
export function OrderDetail({ order, dealer, plan, player, night, onRoute }: { order: Order; dealer: Dealer; plan: Plan | null; player: PlanPoint | null; night: boolean; onRoute: (place: PublishedPlace) => void }) {
  const t = useTranslations("garaje.dealer")
  const tm = useTranslations("movil")
  const { money, date } = useDealerFormat()
  const distance = useDistance()
  const labels = useMapLabels()
  const [asking, setAsking] = React.useState(false)
  const waiting = (order.kind ?? "PURCHASE") === "PURCHASE" && order.state === "PAID"
  const blocked = dealer.busy || Boolean(dealer.notice)
  return (
    <div className="mb-receipt" data-wait={waiting || undefined}>
      <div>
        <h4>{order.transaction !== "0" ? t("receipt", { number: order.transaction }) : order.status}</h4>
        {order.plate ? (
          <Line label={t("plate")}>
            <span className="gd-plate">{order.plate}</span>
          </Line>
        ) : null}
        <Line label={t("operation")}>{t(`op${order.kind ?? "PURCHASE"}`)}</Line>
        <Line label={t("finish")}>{order.previous ? `${order.previous} → ${order.label}` : order.label}</Line>
        <Line label={t("date")}>{date(order.created)}</Line>
        {order.reversal !== "0" ? <Line label={t("reversal")}>{order.reversal}</Line> : null}
        <Line label={t("amount")} strong>
          {money(order.amount)}
        </Line>
        {waiting && !asking ? (
          <GpButton tone="outline" wide disabled={blocked} onClick={() => setAsking(true)}>
            {dealer.busy ? t("cancelling") : t("cancel")}
          </GpButton>
        ) : null}
        {waiting && asking ? (
          <GjAsk
            question={t("confirm", { name: order.name, amount: money(order.amount) })}
            confirm={t("confirmYes")}
            back={t("confirmNo")}
            danger
            busy={blocked}
            onBack={() => setAsking(false)}
            onConfirm={() => {
              setAsking(false)
              void dealer.request(dealer.offset, order)
            }}
          />
        ) : null}
      </div>
      {waiting ? (
        <section>
          <h4>{t("pickupTitle")}</h4>
          <p>{order.sites.length > 0 ? t("pickupHint") : t("noSites")}</p>
          {order.sites.length > 0 ? (
            <div className="mb-receipt-map">
              <RoadMap
                plan={plan}
                skin={night ? "gps-night" : "gps-day"}
                focus={[...order.sites, ...(player ? [player] : [])]}
                maxScale={0.8}
                insets={ROOM}
                pins={order.sites.map((s) => ({ id: s.site, at: { x: s.x, z: s.z }, text: "P", label: s.site, tone: "free", active: true }))}
                player={player}
                labels={labels}
                formatDistance={distance}
              />
            </div>
          ) : null}
          <ul className="mb-points">
            {order.sites.map((site) => {
              const beside = publishedBeside(plan, site)
              return (
                <li key={site.site}>
                  <div>
                    <b>{site.site}</b>
                    <small>{tm("rent.away", { distance: distance(site.blocks) })}</small>
                  </div>
                  {beside ? (
                    <button type="button" className="mb-link" onClick={() => onRoute(beside)}>
                      {tm("takeMe")}
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
