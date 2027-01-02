"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { modelName, type Plan } from "@/components/smartrotom/vial"
import { clock } from "@/app/smartrotom/garaje/_utils/service"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { useDistance } from "@/app/smartrotom/garaje/_hooks/useDistance"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import { siteName } from "@/app/smartrotom/trabajos/_utils/sites"
import type { Rental } from "../_hooks/useRental"
import { publishedBeside, type PublishedPlace } from "../_utils/published"
import { minutesLeft, rentalActions, type Contract, type RentalMove, type RentalPoint } from "../_utils/rental"
import { CardActions, CardHeading, CardName, CardTop, Facts, Line, type CardAction } from "./Card"
import { DispatchSaid } from "./DispatchSaid"
import type { MbIconName } from "./icons"
import { CardPhoto } from "./Photo"
import { RentalState } from "./RentalState"

const ICON: Record<Exclude<RentalMove, "sign">, MbIconName> = { giveBack: "return", overflow: "parking", extend: "clock", claim: "bag", finish: "ok", land: "go" }

/** The vehicle on hire: the time left, the deposit and how to give it back. Only what the server allows now is offered. */
export function RentalCard({
  contract,
  rental,
  points,
  plan,
  returning,
  onReturning,
  onRoute,
  onBack,
}: {
  contract: Contract
  rental: Rental
  points: readonly RentalPoint[]
  plan: Plan | null
  returning: boolean
  onReturning: (open: boolean) => void
  onRoute: (place: PublishedPlace) => void
  onBack: () => void
}) {
  const t = useTranslations("movil")
  const { money } = useDealerFormat()
  const distance = useDistance()
  const { price } = contract
  const { make, name } = modelName(price.model)
  const now = rental.frame?.now ?? 0
  const boat = price.model === "wailord"
  const moves = rentalActions(rental.frame)
  const give = moves.find((a) => a.move === "giveBack")
  const overflow = moves.find((a) => a.move === "overflow")

  if (returning && give) {
    return (
      <>
        <CardHeading title={t("rent.returnTitle")} subject={`${make} ${name}`.trim()} back={t("rent.backToCard")} onBack={() => onReturning(false)} />
        <DispatchSaid dispatch={rental} />
        <div className="mb-body">
          <section className="mb-block">
            <p>{t("rent.returnBody", { amount: money(price.deposit) })}</p>
          </section>
          <ul className="mb-points">
            {points.map((p) => {
              const beside = publishedBeside(plan, p)
              return (
                <li key={p.id}>
                  <div>
                    <b>{p.name}</b>
                    <small>{p.distance !== null ? t("rent.away", { distance: distance(p.distance) }) : t("rent.coords", { x: Math.round(p.x), z: Math.round(p.z) })}</small>
                  </div>
                  {beside ? (
                    <button type="button" className="mb-link" onClick={() => onRoute(beside)}>
                      {t("takeMe")}
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
          <section className="mb-block">
            <h3>{t("rent.farTitle")}</h3>
            <p>{t("rent.farBody", { max: money(price.maximum) })}</p>
          </section>
        </div>
        <footer className="mb-foot">
          <GpButton wide loading={rental.busy} onClick={() => rental.send(give.cmd)}>
            {t("rent.returnHere")}
          </GpButton>
          {overflow ? (
            <GpButton tone="outline" wide disabled={rental.busy} onClick={() => rental.send(overflow.cmd)}>
              {t("rent.move.overflow")}
            </GpButton>
          ) : null}
        </footer>
      </>
    )
  }

  const active = contract.state === "ACTIVE"
  const extend = moves.find((a) => a.move === "extend")
  const actions: CardAction[] = []
  if (active && !contract.extending) {
    actions.push({ id: "extend", icon: "clock", title: t("rent.extend", { amount: money(price.extension) }), hint: t("rent.extendHint"), disabled: !extend || rental.busy, onOpen: () => (extend ? rental.send(extend.cmd) : undefined) })
  }
  if (give) actions.push({ id: "giveBack", icon: "return", title: t("rent.giveBack"), hint: t("rent.returnHint"), onOpen: () => onReturning(true) })
  for (const a of moves) {
    if (a.move === "claim" || a.move === "finish" || (a.move === "land" && boat)) {
      actions.push({ id: a.move, icon: ICON[a.move], title: t(`rent.move.${a.move}`), hint: t(`rent.hint.${a.move}`), disabled: rental.busy, onOpen: () => rental.send(a.cmd) })
    }
  }
  return (
    <>
      <CardTop back={t("vehicles.title")} onBack={onBack}>
        <CardPhoto model={price.model} name={name} />
      </CardTop>
      <div className="mb-body">
        <CardName make={t("rent.onHire")} name={name}>
          <RentalState contract={contract} now={now} />
        </CardName>
        <DispatchSaid dispatch={rental} />
        <p className="mb-where">{t("rent.from", { name: siteName(contract.location) })}</p>
        <Facts
          facts={[
            active && contract.until > now ? { id: "until", label: t("rent.ends"), value: t("rent.minutes", { count: minutesLeft(contract.until, now) }) } : null,
            { id: "deposit", label: t("rent.deposit"), value: money(price.deposit) },
            { id: "fee", label: t("rent.fee"), value: money(price.fee) },
          ]}
        />
        {contract.state === "CLAIM" && contract.claimUntil > now ? (
          <section className="mb-block">
            <Line label={t("rent.claimLeft")}>{clock(contract.claimUntil - now)}</Line>
          </section>
        ) : null}
        <CardActions actions={actions} />
      </div>
    </>
  )
}

