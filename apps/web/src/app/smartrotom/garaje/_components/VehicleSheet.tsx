"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { placeNear, RoadMap, type Plan, type PlanPoint } from "@/components/smartrotom/vial"
import { useDistance } from "../_hooks/useDistance"
import { useMapLabels } from "../_hooks/useMapLabels"
import type { FleetEntry, GaragePanel } from "../_types/fleet"
import { GjButton, GjIcon, type GjIconName } from "./ui"

type Action = { panel: GaragePanel; icon: GjIconName; title: string; hint: string; disabled: boolean }

/** Beyond this the player and the vehicle do not fit one small map: it shows the vehicle's surroundings instead. */
const TOGETHER = 3000

/**
 * The sheet of the chosen vehicle: where it is and how to get there, then what can be done with it. A vehicle on file
 * says what the server is doing with it instead of a position. `desk` is false when the server has no vehicle service.
 */
export function VehicleSheet({
  entry,
  index,
  plan,
  player,
  desk,
  jobActive,
  busy = null,
  onRoute,
  onToggleMark,
  onOpen,
}: {
  entry: FleetEntry
  index: number
  plan: Plan | null
  player: PlanPoint | null
  desk: boolean
  jobActive: boolean
  busy?: "marking" | "unmarking" | null
  onRoute: (ref: string) => void
  onToggleMark: (ref: string, marked: boolean) => void
  onOpen: (panel: GaragePanel) => void
}) {
  const t = useTranslations("garaje.sheet")
  const ta = useTranslations("garaje.action")
  const distance = useDistance()
  const labels = useMapLabels()
  const id = React.useId()
  const { vehicle } = entry
  const position = vehicle?.position
  const place = position ? placeNear(plan, position) : null

  const inWorld = entry.group === "street" || entry.group === "borrowed"
  const hint = (own: string, street = false) => (!desk ? ta("off") : street && !inWorld ? ta("needsStreet") : own)
  const actions: Action[] = !inWorld || !entry.code
    ? []
    : [
        ...(entry.owned ? [{ panel: "parking" as const, icon: "parking" as const, title: ta("parking"), hint: hint(ta("parkingHint")), disabled: !desk }] : []),
        { panel: "tow", icon: "tow", title: jobActive ? ta("towActive") : ta("tow"), hint: hint(jobActive ? ta("towActiveHint") : ta("towHint"), true), disabled: !desk },
        { panel: "keys", icon: "key", title: entry.owned ? ta("keys") : ta("myKey"), hint: hint(entry.owned ? ta("keysHint") : ta("myKeyHint")), disabled: !desk },
      ]

  return (
    <>
      {vehicle ? (
        <section className="gj-where" aria-labelledby={id}>
          {position ? (
            <div className="gj-where-map">
              <RoadMap
                plan={plan}
                skin="garaje"
                focus={player && vehicle.distance <= TOGETHER ? [position, player] : [position]}
                maxScale={vehicle.distance <= TOGETHER ? 0.85 : 0.09}
                insets={{ top: 56, right: 50, bottom: 34, left: 50 }}
                pins={[{ id: entry.key, at: position, text: String(index + 1), tone: "mine", active: true, label: entry.model }]}
                player={vehicle.distance <= TOGETHER ? player : null}
                labels={labels}
                controls={false}
              />
            </div>
          ) : null}
          <div className="gj-block">
            <h3 id={id}>{place ? t("near", { place }) : t("somewhere")}</h3>
            <p>{position ? t("distance", { distance: distance(vehicle.distance), x: position.x, z: position.z }) : t("distanceOnly", { distance: distance(vehicle.distance) })}</p>
            {entry.state === "lastSeen" ? <p>{t("moved")}</p> : null}
            <div className="gj-pair">
              <GjButton onClick={() => onRoute(vehicle.ref)}>{t("route")}</GjButton>
              <GjButton
                tone="outline"
                pressed={vehicle.marked}
                loading={busy !== null}
                aria-label={vehicle.marked ? t("unmarkLabel", { model: entry.model }) : t("markLabel", { model: entry.model })}
                onClick={() => onToggleMark(vehicle.ref, !vehicle.marked)}
              >
                <GjIcon name="flag" />
                {busy ? t("saving") : vehicle.marked ? t("unmark") : t("mark")}
              </GjButton>
            </div>
          </div>
        </section>
      ) : null}

      {entry.state === "stored" ? (
        <section className="gj-block">
          <h3>{t("storedTitle")}</h3>
          <p>{t("storedBody")}</p>
          <GjButton wide disabled={!desk} onClick={() => onOpen("parking")}>
            {t("storedAction")}
          </GjButton>
          {!desk ? <p>{ta("off")}</p> : null}
        </section>
      ) : null}
      {entry.state === "leaving" ? (
        <section className="gj-block">
          <h3>{t("leavingTitle")}</h3>
          <p>{t("leavingBody")}</p>
        </section>
      ) : null}
      {entry.group === "review" ? (
        <section className="gj-block">
          <h3>{entry.state === "review" ? t("reviewTitle") : t("lostTitle")}</h3>
          <p>{entry.state === "lost" ? t("lostBody") : entry.reason === "DUPLICATE" ? t("reviewDuplicate") : t("reviewIdentity")}</p>
          <p className="gj-code">
            {t("reviewCode")}
            <b>{entry.code}</b>
          </p>
        </section>
      ) : null}
      {entry.state === "borrowed" ? (
        <section className="gj-block">
          <h3>{t("borrowedTitle")}</h3>
          <p>{t("borrowedBody")}</p>
        </section>
      ) : null}

      {actions.length > 0 ? (
        <ul className="gj-actions">
          {actions.map((a) => (
            <li key={a.panel}>
              <button type="button" disabled={a.disabled} onClick={() => onOpen(a.panel)}>
                <GjIcon name={a.icon} />
                <span>
                  <b>{a.title}</b>
                  <small>{a.hint}</small>
                </span>
                <GjIcon name="next" className="gj-icon gj-next" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
}
