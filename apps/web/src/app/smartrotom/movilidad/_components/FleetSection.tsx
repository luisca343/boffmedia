"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { openGarage } from "@/services/mcef/mcefApi"
import { setPendingRoadDestination } from "@/services/mcef/roads/pendingDestination"
import { DrivePanel } from "@/app/smartrotom/garaje/_components/DrivePanel"
import { useDealer } from "@/app/smartrotom/garaje/_hooks/useDealer"
import { useGarage } from "@/app/smartrotom/garaje/_hooks/useGarage"
import { useGarageService } from "@/app/smartrotom/garaje/_hooks/useGarageService"
import { useRoadPlan } from "@/app/smartrotom/garaje/_hooks/useRoadPlan"
import { garageErrorKey } from "@/app/smartrotom/garaje/_utils/errors"
import { buildFleet, serviceRefOf } from "@/app/smartrotom/garaje/_utils/fleet"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import { useMarket } from "../_hooks/useMarket"
import type { Rental } from "../_hooks/useRental"
import { isOwnKey, RENTAL_KEY } from "../_utils/fleetKeys"
import { towOf, type Tow } from "../_hooks/useTow"
import type { Place } from "../_utils/place"
import type { PublishedPlace } from "../_utils/published"
import { liveContract } from "../_utils/rental"
import { DealerShop } from "./DealerShop"
import { GetView } from "./GetView"
import { Notice } from "./Notice"
import { RecordsPage } from "./RecordsPage"
import { RentShop } from "./RentShop"
import { UsedShop } from "./UsedShop"
import { FIRST_CARD, VehiclesView, type CardView } from "./VehiclesView"

/**
 * The player's vehicles and the ways to get one. Both read the same garage, desk, dealer, market and rental, so they
 * live here together and going from one to the other asks the game for nothing again.
 */
export function FleetSection({
  place,
  night,
  rental,
  view,
  onView: setView,
  onPlace,
  onBalance,
  onTow,
}: {
  place: Exclude<Place, { section: "go" }>
  night: boolean
  /** Shared with the bar of what is under way, which follows it in every section. */
  rental: Rental
  view: CardView
  onView: (view: CardView) => void
  onPlace: (place: Place) => void
  onBalance: (balance: number | null) => void
  onTow: (tow: Tow | null) => void
}) {
  const t = useTranslations("garaje")
  const { capability, serviceAvailable, markerAvailable, garage, loadError, actionError, busy, setMark, retry } = useGarage()
  const ready = capability === "ready"
  const [order, setOrder] = React.useState<string>()
  const [selling, setSelling] = React.useState(false)
  const [classicFailed, setClassicFailed] = React.useState(false)
  const shop = place.section === "get" ? place.shop : null

  // The desk needs the chosen code and the fleet needs what others lent, which only the desk knows. The chosen code
  // is therefore read from the garage alone, or from the key itself when the vehicle is a borrowed one.
  const own = React.useMemo(() => (garage ? buildFleet(garage) : []), [garage])
  const chosen = own.find((e) => e.key === view.key)
  const code = chosen ? chosen.code : isOwnKey(view.key) ? view.key : own[0]?.code
  const desk = useGarageService(ready && serviceAvailable, code)
  const fleet = React.useMemo(() => (garage ? buildFleet(garage, desk.vehicles) : []), [garage, desk.vehicles])
  const { plan, player } = useRoadPlan(ready)
  const dealer = useDealer(desk.available)
  const mine = desk.vehicles.some((v) => v.code === code && v.owner)
  const market = useMarket(desk.available, mine ? serviceRefOf(desk.vehicles, code) : undefined, shop === "used", desk.refresh)

  // A vehicle that is gone (sold, revoked) gives way to the first; with only borrowed vehicles the first is chosen
  // outright, so the desk learns its code.
  const orphan = isOwnKey(view.key) && fleet.length > 0 && !fleet.some((e) => e.key === view.key)
  const onlyBorrowed = view.key === null && own.length === 0 && fleet.length > 0 && !liveContract(rental.frame)
  React.useEffect(() => {
    if (orphan || onlyBorrowed) setView({ ...FIRST_CARD, key: fleet[0].key })
  }, [orphan, onlyBorrowed, fleet, setView])

  const { job, vehicles } = desk
  React.useEffect(() => onTow(towOf(job, vehicles)), [job, vehicles, onTow])

  const dealerBalance = dealer.frame && dealer.frame.balance >= 0 ? dealer.frame.balance : null
  const balance = dealerBalance ?? rental.frame?.balance ?? null
  React.useEffect(() => {
    onBalance(balance)
    return () => onBalance(null)
  }, [balance, onBalance])

  const routeVehicle = (ref: string) => {
    const entry = fleet.find((e) => e.vehicle?.ref === ref)
    if (!entry) return
    setPendingRoadDestination({ kind: "vehicle", ref, label: entry.model })
    onPlace({ section: "go" })
  }
  const routePlace = (to: PublishedPlace) => {
    setPendingRoadDestination({ kind: "place", label: to.name, x: to.x, z: to.z })
    onPlace({ section: "go" })
  }
  const openClassic = async () => {
    const res = await openGarage()
    setClassicFailed(Boolean(res.error) || res.status !== 200)
  }

  const get = (children: React.ReactNode) => (
    <GetView
      shop={shop ?? "dealer"}
      onShop={(next) => {
        setSelling(false)
        onPlace({ section: "get", shop: next })
      }}
      onSell={
        market.board?.sales
          ? () => {
              setSelling(true)
              onPlace({ section: "get", shop: "used" })
            }
          : undefined
      }
    >
      {children}
    </GetView>
  )
  const rent = <RentShop rental={rental} plan={plan} player={player} night={night} onRoute={routePlace} onRented={() => { setView({ ...FIRST_CARD, key: RENTAL_KEY, open: true }); onPlace({ section: "vehicles", records: false }) }} />

  // Hiring does not go through the garage: it works even while that one is down.
  if (shop === "rent") return get(rent)

  if (!garage) {
    const state =
      capability === "unsupported" ? (
        <Notice title={t("states.unsupportedTitle")} body={t("states.unsupportedBody")}>
          <GpButton onClick={() => void openClassic()}>{t("states.classic")}</GpButton>
          {classicFailed ? <p role="alert">{t("errors.generic")}</p> : null}
        </Notice>
      ) : ready && loadError ? (
        <Notice title={t("states.errorTitle")} body={t(garageErrorKey(loadError))}>
          <GpButton onClick={() => void retry()}>{t("errors.retry")}</GpButton>
        </Notice>
      ) : (
        <Notice busy title={t("states.checking")} body={t("states.checkingBody")} />
      )
    return shop ? get(state) : state
  }

  const problem = actionError ?? loadError
  const paid = dealer.hidePending ? undefined : dealer.frame?.orders.find((o) => (o.kind ?? "PURCHASE") === "PURCHASE" && o.state === "PAID")
  const records = (ref?: string) => {
    setOrder(ref)
    onPlace({ section: "vehicles", records: true })
  }
  return (
    <div className="mb-stack">
      {problem ? (
        <div role="alert" className="mb-banner">
          <p>{t(garageErrorKey(problem))}</p>
          {loadError ? (
            <button type="button" className="mb-link" onClick={() => void retry()}>
              {t("errors.retry")}
            </button>
          ) : null}
        </div>
      ) : !markerAvailable && place.section === "vehicles" ? (
        <div className="mb-banner" data-calm>
          <p>{t("notices.noMarker")}</p>
        </div>
      ) : null}
      <DrivePanel dealer={dealer} />
      {dealer.notice && !(place.section === "vehicles" && place.records) ? (
        <div role="status" className="mb-banner">
          <p>{dealer.notice}</p>
          <button type="button" className="mb-link" onClick={() => void dealer.request(dealer.offset)}>
            {t("dealer.refresh")}
          </button>
        </div>
      ) : null}
      <div className="mb-fill">
        {shop === "dealer" ? get(<DealerShop dealer={dealer} catalog={garage.catalog ?? []} plan={plan} onRoute={routePlace} />) : null}
        {shop === "used"
          ? get(
              <UsedShop
                market={market}
                fleet={fleet}
                finishName={(finish) => dealer.frame?.models.find((m) => m.paint[finish])?.paint[finish][0] ?? finish}
                selling={selling}
                onSelling={setSelling}
                onSell={(key) => {
                  setSelling(false)
                  setView({ key, panel: "sell", returning: false, open: true })
                  onPlace({ section: "vehicles", records: false })
                }}
              />,
            )
          : null}
        {place.section === "vehicles" && place.records ? (
          <RecordsPage
            dealer={dealer}
            history={garage.history ?? []}
            plan={plan}
            player={player}
            night={night}
            initialOrder={order}
            onRoute={routePlace}
            onBack={() => {
              if (dealer.offset) void dealer.request(0)
              onPlace({ section: "vehicles", records: false })
            }}
          />
        ) : null}
        {place.section === "vehicles" && !place.records ? (
          <VehiclesView
            fleet={fleet}
            synced={garage.synced}
            truncated={garage.truncated}
            catalog={garage.catalog ?? []}
            view={view}
            onView={setView}
            desk={desk}
            market={market}
            rental={rental}
            waiting={paid ? { ref: paid.ref, name: paid.name } : null}
            plan={plan}
            player={player}
            night={night}
            busyMark={busy}
            onToggleMark={(ref, marked) => void setMark(ref, marked)}
            onRouteVehicle={routeVehicle}
            onRoutePlace={routePlace}
            onRecords={records}
            onShop={(next) => onPlace({ section: "get", shop: next })}
          />
        ) : null}
      </div>
    </div>
  )
}
