"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { openGarage } from "@/services/mcef/mcefApi"
import { clearPendingRoadDestination, setPendingRoadDestination } from "@/services/mcef/roads/pendingDestination"
import { useGarage } from "../_hooks/useGarage"
import type { GarageVehicle } from "../_types/vehicle"
import { garageErrorKey } from "../_utils/errors"
import { resolveSelection } from "../_utils/selection"
import { plotLabel, toGarageVehicle } from "../_utils/vehicle"
import { GjButton, GjEmptyState } from "./ui"
import { GarageBoard } from "./GarageBoard"
import { VehicleRail } from "./VehicleRail"
import { VehicleSheet } from "./VehicleSheet"
import { Workshop } from "./Workshop"

const GPS_PATH = "/smartrotom/gps"

/**
 * The garage screen: the bay with the selected vehicle, its navy file beside it, and the plaza rail
 * below (GarageBoard). Everything here is a view of the server snapshot; selection lives by `ref`.
 */
export function GarageScreen() {
  const t = useTranslations("garaje")
  const router = useRouter()
  const { capability, markerAvailable, garage, loadError, actionError, busy, setMark, retry } = useGarage()
  const [selectedRef, setSelectedRef] = React.useState<string | null>(null)
  const [markedOnly, setMarkedOnly] = React.useState(false)
  const [classicFailed, setClassicFailed] = React.useState(false)

  const vehicles: GarageVehicle[] = React.useMemo(() => (garage?.vehicles ?? []).map(toGarageVehicle), [garage])
  const selectedId = resolveSelection(
    vehicles.map((v) => v.ref),
    selectedRef,
  )
  const selectedIndex = selectedId === null ? -1 : vehicles.findIndex((v) => v.ref === selectedId)
  const selected = selectedIndex >= 0 ? vehicles[selectedIndex] : null
  const busyForSelected = busy && selected && busy.ref === selected.ref ? (busy.marking ? "marking" : "unmarking") : null

  const openGps = () => {
    clearPendingRoadDestination()
    router.push(GPS_PATH)
  }

  const routeTo = (ref: string) => {
    const vehicle = vehicles.find((v) => v.ref === ref)
    if (!vehicle) return
    setPendingRoadDestination({ kind: "vehicle", ref, label: vehicle.model })
    router.push(GPS_PATH)
  }

  const openClassic = async () => {
    const res = await openGarage()
    setClassicFailed(Boolean(res.error) || res.status !== 200)
  }

  const notices = (
    <>
      {!markerAvailable ? <p className="text-[0.875rem] font-semibold">{t("notices.noMarker")}</p> : null}
      {actionError ? (
        <p role="alert" className="text-[0.9375rem] font-semibold text-gj-coral">
          {t(garageErrorKey(actionError))}
        </p>
      ) : null}
      {loadError ? (
        <p role="status" className="flex flex-wrap items-center gap-2 text-[0.9375rem] font-semibold text-gj-coral">
          {t(garageErrorKey(loadError))}
          <GjButton tone="ink" size="compact" onClick={() => void retry()}>
            {t("errors.retry")}
          </GjButton>
        </p>
      ) : null}
    </>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">{t("title")}</h1>

      {capability === "checking" || capability === "unsupported" || (capability === "ready" && !garage) ? (
        <div className="flex flex-col gap-4 p-6">
          {capability === "checking" ? <GjEmptyState notice title={t("checking")} /> : null}

          {capability === "unsupported" ? (
            <GjEmptyState
              notice
              title={t("unsupported.title")}
              body={t("unsupported.body")}
              action={
                <>
                  <GjButton tone="ink" size="compact" onClick={() => void openClassic()}>
                    {t("classic")}
                  </GjButton>
                  {classicFailed ? <p className="text-[0.875rem] text-gj-coral">{t("errors.generic")}</p> : null}
                </>
              }
            />
          ) : null}

          {capability === "ready" && !garage && loadError ? (
            <GjEmptyState
              notice
              title={t("errors.loadTitle")}
              body={t(garageErrorKey(loadError))}
              action={
                <GjButton tone="accent" size="compact" onClick={() => void retry()}>
                  {t("errors.retry")}
                </GjButton>
              }
            />
          ) : null}

          {capability === "ready" && !garage && !loadError ? <GjEmptyState notice title={t("rail.syncing")} /> : null}
        </div>
      ) : null}

      {capability === "ready" && garage ? (
        <GarageBoard
          workshop={<Workshop vehicle={selected} />}
          sheet={
            <VehicleSheet
              vehicle={selected}
              plot={selected ? plotLabel(selectedIndex) : ""}
              busy={busyForSelected}
              onRoute={routeTo}
              onToggleMark={(ref, marked) => void setMark(ref, marked)}
            />
          }
          notices={notices}
          rail={
            <VehicleRail
              vehicles={vehicles}
              selectedRef={selectedId}
              onSelect={setSelectedRef}
              markedOnly={markedOnly}
              onMarkedOnlyChange={setMarkedOnly}
              onOpenGps={openGps}
              synced={garage.synced}
              truncated={garage.truncated}
            />
          }
        />
      ) : null}
    </div>
  )
}
