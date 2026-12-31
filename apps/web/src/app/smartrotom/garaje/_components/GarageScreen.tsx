"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { openGarage } from "@/services/mcef/mcefApi"
import { clearPendingRoadDestination, setPendingRoadDestination } from "@/services/mcef/roads/pendingDestination"
import { useGarage } from "../_hooks/useGarage"
import { useGarageService } from "../_hooks/useGarageService"
import { useRoadPlan } from "../_hooks/useRoadPlan"
import { garageErrorKey } from "../_utils/errors"
import { buildFleet } from "../_utils/fleet"
import { GarageNotice } from "./GarageNotice"
import { GarageFrame, GarageView } from "./GarageView"
import { MarketDesk } from "./MarketDesk"
import { GjButton } from "./ui"

const GPS_PATH = "/smartrotom/gps"

/** Reads the garage, the service desk and the public roads from the game, and hands them to the view. */
export function GarageScreen() {
  const t = useTranslations("garaje")
  const router = useRouter()
  const { capability, serviceAvailable, markerAvailable, garage, loadError, actionError, busy, setMark, retry } = useGarage()
  const ready = capability === "ready"
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null)
  const [classicFailed, setClassicFailed] = React.useState(false)

  // The desk needs the chosen code and the fleet needs what others lent, which only the desk knows. The chosen code
  // is therefore read from the garage alone, or from the key itself when the vehicle is a borrowed one.
  const own = React.useMemo(() => (garage ? buildFleet(garage) : []), [garage])
  const chosen = own.find((e) => e.key === selectedKey)
  const desk = useGarageService(ready && serviceAvailable, chosen ? chosen.code : (selectedKey ?? own[0]?.code))
  const fleet = React.useMemo(() => (garage ? buildFleet(garage, desk.vehicles) : []), [garage, desk.vehicles])
  const selected = fleet.find((e) => e.key === selectedKey) ?? fleet[0] ?? null
  const { plan, player } = useRoadPlan(ready)

  // A choice that is gone (sold, revoked) falls back to the first; with only borrowed vehicles the first is chosen
  // outright, so the desk learns its code.
  const orphan = selectedKey !== null && fleet.length > 0 && !fleet.some((e) => e.key === selectedKey)
  const onlyBorrowed = selectedKey === null && own.length === 0 && fleet.length > 0
  React.useEffect(() => {
    if (orphan || onlyBorrowed) setSelectedKey(fleet[0].key)
  }, [orphan, onlyBorrowed, fleet])

  const openGps = () => {
    clearPendingRoadDestination()
    router.push(GPS_PATH)
  }
  const routeTo = (ref: string) => {
    const entry = fleet.find((e) => e.vehicle?.ref === ref)
    if (!entry) return
    setPendingRoadDestination({ kind: "vehicle", ref, label: entry.model })
    router.push(GPS_PATH)
  }
  const openClassic = async () => {
    const res = await openGarage()
    setClassicFailed(Boolean(res.error) || res.status !== 200)
  }

  if (capability === "unsupported") {
    return (
      <GarageFrame tab="mine">
        <GarageNotice
          sign="!"
          title={t("states.unsupportedTitle")}
          body={t("states.unsupportedBody")}
          action={
            <>
              <GjButton onClick={() => void openClassic()}>{t("states.classic")}</GjButton>
              {classicFailed ? <p role="alert">{t("errors.generic")}</p> : null}
            </>
          }
        />
      </GarageFrame>
    )
  }
  if (!garage) {
    return (
      <GarageFrame tab="mine" onOpenGps={ready ? openGps : undefined}>
        {ready && loadError ? (
          <GarageNotice sign="!" title={t("states.errorTitle")} body={t(garageErrorKey(loadError))} action={<GjButton onClick={() => void retry()}>{t("errors.retry")}</GjButton>} />
        ) : (
          <GarageNotice busy title={t("states.checking")} body={t("states.checkingBody")} />
        )}
      </GarageFrame>
    )
  }

  const problem = actionError ?? loadError
  const notices = problem ? (
    <div role="alert" className="gj-banner">
      <p>{t(garageErrorKey(problem))}</p>
      {loadError ? (
        <GjButton tone="outline" onClick={() => void retry()}>
          {t("errors.retry")}
        </GjButton>
      ) : null}
    </div>
  ) : !markerAvailable ? (
    <div className="gj-banner" data-calm>
      <p>{t("notices.noMarker")}</p>
    </div>
  ) : null

  return (
    <GarageView
      garage={garage}
      fleet={fleet}
      selected={selected}
      onSelect={setSelectedKey}
      desk={desk}
      plan={plan}
      player={player}
      busyMark={busy}
      onToggleMark={(ref, marked) => void setMark(ref, marked)}
      onRoute={routeTo}
      onOpenGps={openGps}
      notices={<>{notices}{desk.available && <MarketDesk key={selected?.key} vehicle={desk.current?.ref} label={selected?.model} refresh={desk.refresh} />}</>}
    />
  )
}
