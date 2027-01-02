"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import type { Market, ServiceLoan } from "../_hooks/useMarket"
import { bayName } from "../_utils/market"
import { CardName, CardTop } from "./Card"
import { MbState } from "./icons"
import { MarketSaid } from "./MarketSaid"
import { CardPhoto } from "./Photo"
import { LOAN_LOOK, loanModel } from "./serviceLoan"

/** A bus or a tow truck on loan for a job, from either side: who lent it can take it back, who drives it returns it. */
export function ServiceCard({ loan, market, back, onBack }: { loan: ServiceLoan; market: Market; back: string; onBack: () => void }) {
  const t = useTranslations("movil.service")
  const id = React.useId()
  const [bay, setBay] = React.useState("")
  const bays = market.board?.bays ?? []
  const look = LOAN_LOOK[loan.state] ?? LOAN_LOOK.ACCEPTED
  const fleet = (name: string, value?: string) => market.send("marketFleet", { ticket: loan.ticket, name, value })
  const out = loan.state !== "ACCEPTED"
  return (
    <>
      <CardTop back={back} onBack={onBack}>
        <CardPhoto model={loanModel(loan)} name={loan.label} />
      </CardTop>
      <div className="mb-body">
        <CardName make={loan.service === "BUS" ? t("bus") : t("tow")} name={loanModel(loan)}>
          <MbState icon={look.icon} tone={look.tone}>
            {t(`state.${look.text}`)}
          </MbState>
        </CardName>
        <MarketSaid market={market} />
        <section className="mb-block">
          {loan.manager ? (
            <>
              <p>{t("managerBody")}</p>
              <GpButton tone="outline" wide loading={market.busy} onClick={() => fleet("revoke")}>
                {t("revoke")}
              </GpButton>
            </>
          ) : loan.state === "INVITED" ? (
            <>
              <p>{t("invitedBody")}</p>
              <GpButton wide loading={market.busy} onClick={() => fleet("accept")}>
                {t("accept")}
              </GpButton>
            </>
          ) : (
            <>
              <h3>{out ? t("returnTitle") : t("takeTitle")}</h3>
              <label htmlFor={id}>{t("bay")}</label>
              <select id={id} className="gj-input" value={bay} disabled={market.busy || bays.length === 0} onChange={(e) => setBay(e.target.value)}>
                <option value="">{bays.length > 0 ? t("chooseBay") : t("noBays")}</option>
                {bays.map((b) => (
                  <option key={b} value={b}>
                    {bayName(b)}
                  </option>
                ))}
              </select>
              <GpButton wide loading={market.busy} disabled={!bay} onClick={() => fleet(out ? "return" : "take", bay)}>
                {out ? t("return") : t("take")}
              </GpButton>
            </>
          )}
        </section>
      </div>
    </>
  )
}
