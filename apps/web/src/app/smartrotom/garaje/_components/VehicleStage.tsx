"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { GarageModel } from "@/services/mcef/mcefApi"
import { modelName, Vehicle } from "@/components/smartrotom/vial"
import type { FleetEntry } from "../_types/fleet"
import { plotLabel } from "../_utils/vehicle"
import { GjIcon, GjStatus } from "./ui"

/**
 * The bay: the painted number on the wall, the vehicle on the floor and its facts along the front. The number is the
 * vehicle's place in the list and only decorates. A fact the server did not send is left out, never shown as zero.
 */
export function VehicleStage({ entry, plate, index, info, onBack }: { entry: FleetEntry; plate?: string | null; index: number; info?: GarageModel; onBack?: () => void }) {
  const t = useTranslations("garaje")
  const { make, name } = modelName(entry.model)
  const { fuel, damage } = entry.vehicle ?? {}
  const facts = [
    plate ? { id: "plate", label: "Matrícula", value: plate } : entry.code ? { id: "code", label: t("facts.code"), value: entry.code } : null,
    fuel !== undefined ? { id: "fuel", label: t("facts.fuel"), value: t("facts.fuelValue", { count: fuel }) } : null,
    damage !== undefined ? { id: "damage", label: t("facts.damage"), value: damage > 0 ? String(Math.ceil(damage)) : t("facts.noDamage") } : null,
    info ? { id: "seats", label: t(`family.${info.family}`), value: t("facts.seats", { count: info.seats }) } : null,
  ].filter((f) => f !== null)
  return (
    <div className="gj-stage" data-model={info?.id}>
      <div aria-hidden className="gj-wall">
        <b>{plotLabel(index)}</b>
      </div>
      <svg aria-hidden className="gj-floor" viewBox="0 0 1000 400" preserveAspectRatio="none">
        <path d="M150 0L-260 400H-215L170 0ZM850 0L1260 400H1215L830 0Z" />
      </svg>
      {onBack ? (
        <button type="button" className="gj-to-list" onClick={onBack}>
          <GjIcon name="back" />
          {t("sheet.list")}
        </button>
      ) : null}
      <div className="gj-name" data-long={name.split(" ").some((word) => word.length > 9) || undefined}>
        {make ? <p>{make}</p> : null}
        <h2>{name}</h2>
        <GjStatus state={entry.state}>{t(`state.${entry.state}`)}</GjStatus>
      </div>
      <div className="gj-car">
        <Vehicle model={entry.model} alt={entry.model} reflection />
      </div>
      {facts.length > 0 ? (
        <dl className="gj-facts">
          {facts.map((f) => (
            <div key={f.id}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  )
}
