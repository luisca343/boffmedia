"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { useNight } from "@/app/smartrotom/gps/_hooks/useNight"
import { useJob } from "@/app/smartrotom/trabajos/_hooks/useJob"
import { setPendingRoadDestination } from "@/services/mcef/roads/pendingDestination"
import { useJourney } from "../_hooks/useJourney"
import { useRental } from "../_hooks/useRental"
import { useTow, type Tow } from "../_hooks/useTow"
import { RENTAL_KEY } from "../_utils/fleetKeys"
import { placeHref, readPlace, startOf, type Place } from "../_utils/place"
import { CurrentBar } from "./CurrentBar"
import { FleetSection } from "./FleetSection"
import { GoSection } from "./GoSection"
import { JobSheet } from "./JobSheet"
import { MobilityFrame } from "./MobilityFrame"
import { useCurrentItems } from "./useCurrentItems"
import { FIRST_CARD, type CardView } from "./VehiclesView"

/**
 * The app: the URL says which section is open, so the phone's «back» goes through them like through pages. What is under
 * way (the job, the tow and the rental) lives here, because its bar is in every section.
 */
export function MobilityScreen() {
  const place = readPlace(useSearchParams())
  const [night, setNight] = useNight()
  const [balance, setBalance] = React.useState<number | null>(null)
  const [card, setCard] = React.useState<CardView>(FIRST_CARD)
  const [deskTow, setDeskTow] = React.useState<Tow | null>(null)
  // The GPS takes a destination only when it opens, so sending it to another one opens it again.
  const [trip, setTrip] = React.useState(0)
  const go = (next: Place) => window.history.pushState(null, "", placeHref(next))
  const onMap = place.section === "go"

  const current = useJob()
  const journey = useJourney(current.job)
  const roadTow = useTow(onMap)
  const tow = onMap ? roadTow : deskTow
  const rental = useRental(true, place.section === "get" && place.shop === "rent")

  const route = () => {
    if (!journey.place) return
    const { name, x, z } = journey.place
    setPendingRoadDestination({ kind: "place", label: name, x, z })
    setTrip((n) => n + 1)
    go({ section: "go" })
  }
  const openCard = (view: Partial<CardView>) => {
    setCard({ ...FIRST_CARD, ...view, open: true })
    go({ section: "vehicles", records: false })
  }
  const items = useCurrentItems({
    job: current.job,
    journey,
    tow,
    rental,
    onJob: () => go({ section: "go", job: true }),
    onRoute: route,
    onTow: () => openCard({ key: tow?.vehicle?.code ?? null, panel: "tow" }),
    onRental: () => openCard({ key: RENTAL_KEY }),
  })
  // What is already open in full is not repeated at the foot.
  const inCard = place.section === "vehicles" && !place.records && card.open ? card.key : null
  const shown = items.filter(({ id }) => (id === "job" ? !(onMap && place.job) : id === "tow" ? inCard === null || inCard !== tow?.vehicle?.code : inCard !== RENTAL_KEY))

  return (
    <MobilityFrame section={place.section} onSection={(section) => go(startOf(section))} balance={balance} night={night} onNightChange={setNight} current={<CurrentBar items={shown} />}>
      {place.section === "go" ? (
        <>
          <GoSection key={trip} night={night} onNightChange={setNight} onVehicles={() => go(startOf("vehicles"))} />
          {place.job ? <JobSheet current={current} journey={journey} onRoute={route} onClose={() => go({ section: "go" })} /> : null}
        </>
      ) : (
        <FleetSection place={place} night={night} rental={rental} view={card} onView={setCard} onPlace={go} onBalance={setBalance} onTow={setDeskTow} />
      )}
    </MobilityFrame>
  )
}
