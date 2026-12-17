"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { GarageVehicle } from "../_types/vehicle"
import { plotLabel } from "../_utils/vehicle"
import { cn } from "@/lib/utils"
import { GjButton, GjEmptyState, GjVehicleCard } from "./ui"
import { GjNavIcon, GjFlagIcon } from "./ui/icons"

/**
 * The plaza rail (design 81): the title with the count on the left; «Mis marcas» and «Abrir GPS»
 * on the right; then the plazas as a strip of cards that scrolls and snaps. The caller owns the
 * filter state so it survives a list refresh. `synced=false` shows the first-sync copy instead of
 * an empty rail. `onOpenGps` is absent in the catalogue, so the link is simply not drawn there.
 */
export function VehicleRail({
  vehicles,
  selectedRef,
  onSelect,
  markedOnly,
  onMarkedOnlyChange,
  onOpenGps,
  synced = true,
  truncated = false,
}: {
  vehicles: GarageVehicle[]
  selectedRef: string | null
  onSelect: (ref: string) => void
  markedOnly: boolean
  onMarkedOnlyChange: (next: boolean) => void
  onOpenGps?: () => void
  synced?: boolean
  truncated?: boolean
}) {
  const t = useTranslations("garaje")
  const shown = markedOnly ? vehicles.filter((v) => v.marked) : vehicles
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-gj text-[1.5rem] font-extrabold leading-none">{t("rail.title", { count: vehicles.length })}</h2>
        <div className="flex flex-wrap items-center gap-5">
          {truncated ? <p className="font-gj text-[0.8125rem] text-gj-last">{t("rail.truncated", { count: vehicles.length })}</p> : null}
          <GjButton tone="ghost" size="compact" pressed={markedOnly} className={cn("min-h-[36px] gap-2 px-0 text-[0.9375rem] font-bold", markedOnly && "underline underline-offset-4")} onClick={() => onMarkedOnlyChange(!markedOnly)}>
            <GjFlagIcon className="h-4 w-4" />
            {t("rail.markedFilter", { count: vehicles.filter((v) => v.marked).length })}
          </GjButton>
          {onOpenGps ? (
            <GjButton tone="ghost" size="compact" className="min-h-[36px] gap-2 px-0 text-[0.9375rem] font-bold" onClick={onOpenGps}>
              <GjNavIcon className="h-4 w-4" />
              {t("openGps")}
            </GjButton>
          ) : null}
        </div>
      </div>
      {!synced ? (
        <GjEmptyState notice title={t("rail.syncing")} />
      ) : shown.length === 0 ? (
        <GjEmptyState
          notice
          title={markedOnly ? t("rail.noMarksTitle") : t("rail.noVehiclesTitle")}
          body={markedOnly ? t("rail.noMarksBody") : t("rail.noVehiclesBody")}
        />
      ) : (
        <div role="group" aria-label={t("rail.label")} className="flex snap-x snap-mandatory gap-[22px] overflow-x-auto overflow-y-hidden pb-2 pt-1">
          {shown.map((vehicle) => (
            <GjVehicleCard
              key={vehicle.ref}
              plot={plotLabel(vehicles.indexOf(vehicle))}
              vehicle={vehicle}
              statusLabel={vehicle.status === "lastSeen" ? t("status.lastSeen") : vehicle.status === "driving" ? t("status.driving") : t("status.live")}
              markedLabel={t("rail.markedLabel")}
              selected={vehicle.ref === selectedRef}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  )
}
