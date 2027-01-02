"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { GarageModel, ServiceAction } from "@/services/mcef/mcefApi"
import { modelName, placeNear, type Plan } from "@/components/smartrotom/vial"
import { KeysPanel } from "@/app/smartrotom/garaje/_components/KeysPanel"
import { ParkingPanel } from "@/app/smartrotom/garaje/_components/ParkingPanel"
import { TowPanel } from "@/app/smartrotom/garaje/_components/TowPanel"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { useDistance } from "@/app/smartrotom/garaje/_hooks/useDistance"
import type { GarageDesk } from "@/app/smartrotom/garaje/_hooks/useGarageService"
import type { FleetEntry } from "@/app/smartrotom/garaje/_types/fleet"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import type { Market } from "../_hooks/useMarket"
import { CardActions, CardHeading, CardName, CardTop, Facts, type CardAction } from "./Card"
import { MbIcon } from "./icons"
import { InvitePanel } from "./InvitePanel"
import { MarketSaid } from "./MarketSaid"
import { CardPhoto } from "./Photo"
import { SellPanel } from "./SellPanel"
import { TowProgress } from "./TowProgress"
import { VehicleState } from "./VehicleState"

export type VehiclePanel = "sheet" | "parking" | "tow" | "keys" | "sell" | "invite"

/** Everything of one vehicle: what it is, where it is, and what can be done with it, each thing one page in. */
export function VehicleCard({
  entry,
  info,
  desk,
  market,
  plan,
  panel,
  onPanel,
  busyMark,
  onToggleMark,
  onRoute,
  onAdverts,
  onBack,
}: {
  entry: FleetEntry
  info?: GarageModel
  desk: GarageDesk
  market: Market
  plan: Plan | null
  panel: VehiclePanel
  onPanel: (panel: VehiclePanel) => void
  busyMark: boolean
  onToggleMark: (ref: string, marked: boolean) => void
  onRoute: (ref: string) => void
  onAdverts: () => void
  onBack: () => void
}) {
  const t = useTranslations("movil")
  const tg = useTranslations("garaje")
  const { money } = useDealerFormat()
  const distance = useDistance()
  const { make, name } = modelName(entry.model)
  const { vehicle } = entry
  const { current } = desk
  const { board } = market
  const service = desk.vehicles.find((v) => v.code === entry.code)
  const towed = service?.active === true
  const near = vehicle?.position ? placeNear(plan, vehicle.position) : null

  const send = (action: ServiceAction, value?: string, who?: string) => desk.send(action, value, who)

  if (panel !== "sheet") {
    const ofMarket = panel === "sell" || panel === "invite"
    const title = {
      parking: entry.state === "stored" ? tg("parking.releaseTitle") : tg("parking.storeTitle"),
      tow: current?.job ? tg("tow.activeTitle") : tg("tow.title"),
      keys: entry.owned ? tg("keys.title") : tg("keys.myTitle"),
      sell: t("sell.title"),
      invite: t("service.inviteTitle"),
    }[panel]
    return (
      <>
        <CardHeading title={title} subject={entry.model} back={tg("sheet.back")} onBack={() => onPanel("sheet")} />
        {ofMarket ? (
          <>
            <MarketSaid market={market} />
            {panel === "sell" ? <SellPanel model={entry.model} stored={entry.state === "stored"} market={market} onAdverts={onAdverts} /> : <InvitePanel market={market} />}
          </>
        ) : (
          <>
            {desk.notice ? (
              <div role="status" className="gj-said" data-kind={desk.notice.kind}>
                <p>{desk.notice.kind === "denied" && desk.notice.text ? desk.notice.text : tg(`desk.notice.${desk.notice.kind}`)}</p>
                {desk.notice.kind === "lost" ? (
                  <button type="button" className="gj-link" onClick={desk.refresh}>
                    {tg("desk.refresh")}
                  </button>
                ) : null}
              </div>
            ) : null}
            {panel === "tow" && current?.job ? <TowProgress job={current.job} /> : null}
            {!current ? (
              <p role="status" className="mb-block">
                {desk.available ? tg("desk.loading") : tg("action.off")}
              </p>
            ) : panel === "parking" ? (
              <ParkingPanel entry={entry} frame={current} blocked={desk.blocked} plan={plan} onSend={send} />
            ) : panel === "tow" ? (
              <TowPanel frame={current} blocked={desk.blocked} onSend={send} />
            ) : (
              <KeysPanel key={entry.key} entry={entry} frame={current} blocked={desk.blocked} onSend={send} />
            )}
          </>
        )}
      </>
    )
  }

  const inWorld = entry.group === "street" || entry.group === "borrowed"
  const off = desk.available ? null : tg("action.off")
  const actions: CardAction[] = []
  if (inWorld && entry.code) {
    if (entry.owned) actions.push({ id: "parking", icon: "parking", title: tg("action.parking"), hint: off ?? tg("action.parkingHint"), disabled: off !== null, onOpen: () => onPanel("parking") })
    actions.push({ id: "tow", icon: "tow", title: towed ? tg("action.towActive") : tg("action.tow"), hint: off ?? (towed ? tg("action.towActiveHint") : tg("action.towHint")), disabled: off !== null, onOpen: () => onPanel("tow") })
    actions.push({ id: "keys", icon: "key", title: entry.owned ? tg("action.keys") : tg("action.myKey"), hint: off ?? (entry.owned ? tg("action.keysHint") : tg("action.myKeyHint")), disabled: off !== null, onOpen: () => onPanel("keys") })
  }
  // The pound comes first: nothing can be sold or lent while it holds the vehicle.
  const free = !board?.custody || board.custody === "WARNING"
  if (entry.owned && board && free && (board.sales || board.buyback)) actions.push({ id: "sell", icon: "tag", title: t("sell.action"), hint: t("sell.hint"), onOpen: () => onPanel("sell") })
  if (entry.owned && board?.fleet && free) actions.push({ id: "invite", icon: "person", title: t("service.invite"), hint: t("service.inviteHint"), onOpen: () => onPanel("invite") })

  return (
    <>
      <CardTop back={tg("sheet.list")} onBack={onBack}>
        <CardPhoto model={entry.model} name={entry.model} />
      </CardTop>
      <div className="mb-body">
        <CardName make={make} name={name}>
          <VehicleState entry={entry} towed={towed} />
        </CardName>
        {vehicle ? (
          <>
            <p className="mb-where">
              {near ? t("vehicles.nearAt", { place: near, distance: distance(vehicle.distance) }) : tg("sheet.distanceOnly", { distance: distance(vehicle.distance) })}
              {entry.state === "lastSeen" ? ` ${tg("sheet.moved")}` : ""}
            </p>
            <div className="mb-pair">
              <GpButton onClick={() => onRoute(vehicle.ref)}>
                <MbIcon name="go" solid />
                {t("takeMe")}
              </GpButton>
              <GpButton
                tone="outline"
                loading={busyMark}
                aria-pressed={vehicle.marked}
                aria-label={vehicle.marked ? tg("sheet.unmarkLabel", { model: entry.model }) : tg("sheet.markLabel", { model: entry.model })}
                onClick={() => onToggleMark(vehicle.ref, !vehicle.marked)}
              >
                <MbIcon name="flag" solid={vehicle.marked} />
                {busyMark ? tg("sheet.saving") : vehicle.marked ? tg("sheet.unmark") : tg("sheet.mark")}
              </GpButton>
            </div>
          </>
        ) : null}
        {board?.custody ? (
          <section className="mb-block">
            <h3>{board.custody === "WARNING" ? t("pound.warning") : t("pound.title")}</h3>
            <p>{[board.place, board.rate].filter(Boolean).join(" · ")}</p>
            {board.paymentPending ? <p role="status">{t("pound.paying")}</p> : null}
            {!board.paymentPending && board.frozen && board.custody === "STORED" ? <p>{t("pound.frozen")}</p> : null}
            {!board.paymentPending && (board.custody === "STORED" || board.custody === "PAID") && board.cost !== undefined ? (
              <GpButton wide loading={market.busy} onClick={() => market.send("marketClaim", { value: String(board.cost) })}>
                {board.custody === "PAID" ? t("pound.collect") : t("pound.pay", { amount: money(board.cost) })}
              </GpButton>
            ) : null}
          </section>
        ) : null}
        <MarketSaid market={market} />
        {entry.state === "stored" ? (
          <section className="mb-block">
            <h3>{tg("sheet.storedTitle")}</h3>
            <p>{off ?? tg("sheet.storedBody")}</p>
            <GpButton wide disabled={!desk.available} onClick={() => onPanel("parking")}>
              {tg("sheet.storedAction")}
            </GpButton>
          </section>
        ) : null}
        {entry.state === "leaving" ? (
          <section className="mb-block">
            <h3>{tg("sheet.leavingTitle")}</h3>
            <p>{tg("sheet.leavingBody")}</p>
          </section>
        ) : null}
        {entry.group === "review" ? (
          <section className="mb-block">
            <h3>{entry.state === "review" ? tg("sheet.reviewTitle") : tg("sheet.lostTitle")}</h3>
            <p>{entry.state === "lost" ? tg("sheet.lostBody") : entry.reason === "DUPLICATE" ? tg("sheet.reviewDuplicate") : tg("sheet.reviewIdentity")}</p>
            <p className="mb-code">
              {tg("sheet.reviewCode")} <b>{entry.code}</b>
            </p>
          </section>
        ) : null}
        {entry.state === "borrowed" ? (
          <section className="mb-block">
            <h3>{tg("sheet.borrowedTitle")}</h3>
            <p>{tg("sheet.borrowedBody")}</p>
          </section>
        ) : null}
        <Facts
          facts={[
            vehicle?.fuel !== undefined ? { id: "fuel", label: tg("facts.fuel"), value: tg("facts.fuelValue", { count: vehicle.fuel }) } : null,
            vehicle?.damage !== undefined ? { id: "damage", label: tg("facts.damage"), value: vehicle.damage > 0 ? String(Math.ceil(vehicle.damage)) : tg("facts.noDamage") } : null,
            service?.plate ? { id: "plate", label: t("vehicles.plate"), value: service.plate } : info ? { id: "seats", label: t("vehicles.seats"), value: String(info.seats) } : null,
          ]}
        />
        <CardActions actions={actions} />
      </div>
    </>
  )
}
