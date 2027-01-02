"use client"

import { useTranslations } from "next-intl"
import type { GarageModel } from "@/services/mcef/mcefApi"
import type { Plan, PlanPoint } from "@/components/smartrotom/vial"
import type { GarageDesk } from "@/app/smartrotom/garaje/_hooks/useGarageService"
import type { FleetEntry } from "@/app/smartrotom/garaje/_types/fleet"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import type { Market } from "../_hooks/useMarket"
import type { Rental } from "../_hooks/useRental"
import { loanKey, RENTAL_KEY } from "../_utils/fleetKeys"
import type { PublishedPlace } from "../_utils/published"
import { liveContract, rentalPoints, type RentalModel } from "../_utils/rental"
import { FleetList } from "./FleetList"
import { FleetMap } from "./FleetMap"
import { Notice } from "./Notice"
import { RentalCard } from "./RentalCard"
import { ServiceCard } from "./ServiceCard"
import { VehicleCard, type VehiclePanel } from "./VehicleCard"

/** What the card shows, and whether it covers the list where there is no room for both. */
export type CardView = { key: string | null; panel: VehiclePanel; returning: boolean; open: boolean }

/** Nothing chosen yet: the first of the list is on show. */
export const FIRST_CARD: CardView = { key: null, panel: "sheet", returning: false, open: false }

export type VehiclesViewProps = {
  fleet: readonly FleetEntry[]
  synced: boolean
  truncated: boolean
  catalog: readonly GarageModel[]
  view: CardView
  onView: (view: CardView) => void
  desk: GarageDesk
  market: Market
  rental: Rental
  waiting: { ref: string; name: string } | null
  plan: Plan | null
  player: PlanPoint | null
  night: boolean
  busyMark: { ref: string } | null
  onToggleMark: (ref: string, marked: boolean) => void
  onRouteVehicle: (ref: string) => void
  onRoutePlace: (place: PublishedPlace) => void
  onRecords: (order?: string) => void
  onShop: (shop: "dealer" | "used" | "rent") => void
}

/** «Mis vehículos»: the list, the map and the card of the chosen one. It holds no server state of its own. */
export function VehiclesView({ fleet, synced, truncated, catalog, view, onView, desk, market, rental, waiting, plan, player, night, busyMark, onToggleMark, onRouteVehicle, onRoutePlace, onRecords, onShop }: VehiclesViewProps) {
  const t = useTranslations("movil")
  const tg = useTranslations("garaje")
  const contract = liveContract(rental.frame)
  const loans = market.board?.loans ?? []

  // The choice, or what comes first in the list when there is none or it is gone.
  const loan = loans.find((l) => loanKey(l.ticket) === view.key)
  const own = fleet.find((e) => e.key === view.key)
  const onHire = contract !== null && !loan && !own
  const entry = own ?? (loan || onHire ? null : (fleet[0] ?? null))
  const service = loan ?? (!entry && !onHire ? loans[0] : undefined)
  const key = entry?.key ?? (onHire ? RENTAL_KEY : service ? loanKey(service.ticket) : null)

  const points = onHire ? rentalPoints(rental.frame, contract.price.model as RentalModel, player) : []
  const running = desk.vehicles.find((v) => v.active)?.code
  const mode = entry && desk.current && (view.panel === "parking" || (view.panel === "tow" && desk.current.job)) ? view.panel : "sheet"
  const close = () => onView({ ...view, open: false })

  return (
    <div className="mb-fleet" data-open={view.open || undefined}>
      <FleetMap fleet={fleet} selected={entry} frame={desk.current} mode={mode === "parking" || mode === "tow" ? mode : "sheet"} points={points} plan={plan} player={player} night={night} onSelect={(next) => onView({ key: next, panel: "sheet", returning: false, open: true })} />
      {key === null ? (
        synced ? (
          <Notice title={t("vehicles.emptyTitle")} body={t("vehicles.emptyBody")}>
            <div className="mb-notice-acts">
              <GpButton onClick={() => onShop("dealer")}>{t("vehicles.emptyGet")}</GpButton>
              <GpButton tone="outline" onClick={() => onShop("rent")}>
                {t("vehicles.emptyRent")}
              </GpButton>
              <button type="button" className="mb-link" onClick={() => onRecords(waiting?.ref)}>
                {waiting ? t("vehicles.pickup", { name: waiting.name }) : t("records.title")}
              </button>
            </div>
          </Notice>
        ) : (
          <Notice busy title={tg("states.syncing")} body={tg("states.syncingBody")} />
        )
      ) : (
        <>
          <FleetList fleet={fleet} contract={contract} now={rental.frame?.now ?? 0} loans={loans} activeCode={running} selectedKey={key} waiting={waiting} truncated={truncated} onSelect={(next) => onView({ key: next, panel: "sheet", returning: false, open: true })} onRecords={onRecords} />
          <aside className="mb-card" aria-label={tg("sheet.label")}>
            {entry ? (
              <VehicleCard
                key={entry.key}
                entry={entry}
                info={catalog.find((m) => m.name === entry.model)}
                desk={desk}
                market={market}
                plan={plan}
                panel={view.panel}
                onPanel={(panel) => onView({ ...view, key: entry.key, panel, open: true })}
                busyMark={busyMark !== null && busyMark.ref === entry.vehicle?.ref}
                onToggleMark={onToggleMark}
                onRoute={onRouteVehicle}
                onAdverts={() => onShop("used")}
                onBack={close}
              />
            ) : onHire ? (
              <RentalCard contract={contract} rental={rental} points={points} plan={plan} returning={view.returning} onReturning={(returning) => onView({ ...view, key: RENTAL_KEY, returning, open: true })} onRoute={onRoutePlace} onBack={close} />
            ) : service ? (
              <ServiceCard key={service.ticket} loan={service} market={market} back={t("vehicles.title")} onBack={close} />
            ) : null}
          </aside>
        </>
      )}
    </div>
  )
}
