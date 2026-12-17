"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { GarageVehicle } from "../_types/vehicle"
import { formatBlock } from "../_utils/vehicle"
import { GjButton, GjStatus, GjTicket } from "./ui"
import { GjFlagIcon, GjNavIcon } from "./ui/icons"

/**
 * The navy file of the vehicle (design 81). The ticket states where the car is: «Localizado» while
 * it is loaded, «Última ubicación conocida» otherwise, never a relative time. The place is always
 * «Ubicación sin nombre»; coordinates appear only when the server sent them (the owner). No paint
 * line: the colour is part of the drawing, not a fact the game reports. `busy` locks both actions
 * while a mark is being saved or removed, so nothing is sent twice.
 */
export function VehicleSheet({
  vehicle,
  plot,
  busy = null,
  onRoute,
  onToggleMark,
  routeDisabled = false,
}: {
  vehicle: GarageVehicle | null
  plot: string
  busy?: "marking" | "unmarking" | null
  onRoute: (ref: string) => void
  onToggleMark: (ref: string, marked: boolean) => void
  routeDisabled?: boolean
}) {
  const t = useTranslations("garaje")
  if (!vehicle) {
    return (
      <section className="flex h-full min-h-0 flex-col justify-center gap-3 bg-gj-ink p-[35px] text-gj-paper">
        <p className="font-gj-display text-[1.5rem] leading-tight">{t("sheet.none")}</p>
      </section>
    )
  }
  const statusLabel = vehicle.status === "lastSeen" ? t("status.lastSeen") : t("status.live")
  const loading = busy !== null
  return (
    <section
      aria-labelledby="gj-sheet-title"
      className="flex h-full min-h-0 flex-col justify-between gap-4 overflow-hidden bg-gj-ink px-[35px] py-7 text-gj-paper max-[759px]:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-gj-mono text-[0.8125rem] font-bold uppercase tracking-[0.14em]">{t("sheet.kicker")}</p>
        <span className="-rotate-[3deg] bg-gj-yellow px-3 py-1 font-gj-mono text-[0.9375rem] font-bold text-gj-ink shadow-[3px_3px_0_0_#FFF5DA]">
          {t("sheet.stamp", { plot })}
        </span>
      </div>

      <div className="min-w-0">
        <h2 id="gj-sheet-title" className="font-gj text-[clamp(3rem,5.4vw,4.25rem)] font-extrabold italic leading-[0.95] tracking-[-0.015em] [overflow-wrap:anywhere]">
          {vehicle.model}
        </h2>
        {vehicle.pinned || vehicle.status === "driving" ? (
          <p className="mt-2 flex flex-wrap gap-3">
            {vehicle.status === "driving" ? (
              <GjStatus tone="driving" className="text-gj-paper">
                {t("status.driving")}
              </GjStatus>
            ) : null}
            {vehicle.pinned ? (
              <GjStatus tone="neutral" className="text-gj-paper">
                {t("sheet.pinned")}
              </GjStatus>
            ) : null}
          </p>
        ) : null}
      </div>

      <GjTicket labelledBy="gj-ticket-title">
        <GjStatus tone={vehicle.status} className="text-[0.8125rem] uppercase tracking-[0.1em]">
          <span id="gj-ticket-title">{statusLabel}</span>
        </GjStatus>
        <p className="font-gj text-[1.625rem] font-extrabold leading-tight">{t("sheet.placeUnnamed")}</p>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[0.9375rem]">
          <span>{t("sheet.distance", { blocks: Math.round(vehicle.distance) })}</span>
          {vehicle.position ? (
            <span className="font-gj-mono text-[0.8125rem] font-semibold">
              X {formatBlock(vehicle.position.x)} · Z {formatBlock(vehicle.position.z)}
            </span>
          ) : null}
        </div>
      </GjTicket>

      <div className="flex flex-wrap gap-3">
        <GjButton tone="accent" size="lg" className="min-w-[200px] flex-1" disabled={routeDisabled} onClick={() => onRoute(vehicle.ref)}>
          <GjNavIcon className="h-5 w-5" />
          {t("actions.route")}
        </GjButton>
        <GjButton
          tone="dark"
          size="lg"
          className="min-w-[150px]"
          pressed={vehicle.marked}
          loading={loading}
          aria-label={vehicle.marked ? t("actions.unmarkLabel", { model: vehicle.model }) : t("actions.markLabel", { model: vehicle.model })}
          onClick={() => onToggleMark(vehicle.ref, !vehicle.marked)}
        >
          <GjFlagIcon className="h-5 w-5" />
          {loading ? (busy === "marking" ? t("actions.marking") : t("actions.unmarking")) : vehicle.marked ? t("actions.unmark") : t("actions.mark")}
        </GjButton>
      </div>

      <div className="flex items-end justify-between gap-4">
        <p className="text-[0.875rem] text-gj-paper/85">{t("sheet.note")}</p>
        <span
          aria-hidden
          className="h-3 w-24 shrink-0 opacity-80"
          style={{ backgroundImage: "repeating-linear-gradient(-45deg, rgb(var(--gj-paper)) 0 4px, transparent 4px 9px)" }}
        />
      </div>
    </section>
  )
}
