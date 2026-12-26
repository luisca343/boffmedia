"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { modelName, Vehicle } from "@/components/smartrotom/vial"
import type { FleetEntry } from "../_types/fleet"
import { groupFleet } from "../_utils/fleet"
import { GjIcon, GjStatus } from "./ui"

/** Side pictures at one share of their size, so a scooter is small beside a van; the long ones shrink to the row. */
const ROW = { width: 96, height: 40, scale: 0.17 }
const rowScale = (width: number, height: number) => Math.min(ROW.scale, ROW.width / width, ROW.height / height)

/**
 * Every vehicle of the player in one list, under the place it is in: out in the world, stored, under review or lent.
 * Choosing one fills the stage and the panel; `markedOnly` keeps the ones marked on the in-game map.
 */
export function VehicleList({
  fleet,
  selectedKey,
  onSelect,
  markedOnly,
  onMarkedOnlyChange,
  truncated = false,
}: {
  fleet: readonly FleetEntry[]
  selectedKey: string | null
  onSelect: (key: string) => void
  markedOnly: boolean
  onMarkedOnlyChange: (next: boolean) => void
  truncated?: boolean
}) {
  const t = useTranslations("garaje.list")
  const ts = useTranslations("garaje.state")
  const id = React.useId()
  const shown = markedOnly ? fleet.filter((e) => e.vehicle?.marked) : fleet
  return (
    <aside className="gj-list" aria-label={t("title")}>
      <div className="gj-list-top">
        <h2>{t("title")}</h2>
        <button type="button" className="gj-filter" aria-pressed={markedOnly} onClick={() => onMarkedOnlyChange(!markedOnly)}>
          <GjIcon name="flag" />
          <span>{t("marked")}</span>
        </button>
      </div>
      <div className="gj-rows">
        {groupFleet(shown).map(({ group, entries }) => (
          <section key={group} aria-labelledby={`${id}-${group}`}>
            <h3 id={`${id}-${group}`}>{t(`group.${group}`)}</h3>
            {entries.map((entry) => (
              <button key={entry.key} type="button" className="gj-row" aria-current={entry.key === selectedKey || undefined} onClick={() => onSelect(entry.key)}>
                <span className="gj-row-art">
                  <Vehicle model={entry.model} view="side" scale={rowScale} />
                </span>
                <span className="gj-row-text">
                  <b>{modelName(entry.model).short}</b>
                  <GjStatus state={entry.state}>{ts(entry.state)}</GjStatus>
                </span>
                {entry.vehicle?.marked ? (
                  <span className="gj-row-flag">
                    <GjIcon name="flag" />
                    <span className="sr-only">{t("isMarked")}</span>
                  </span>
                ) : null}
              </button>
            ))}
          </section>
        ))}
        {markedOnly && shown.length === 0 ? <p className="gj-hint">{t("noMarks")}</p> : null}
        {truncated ? <p className="gj-hint">{t("truncated", { count: fleet.length })}</p> : null}
      </div>
    </aside>
  )
}
