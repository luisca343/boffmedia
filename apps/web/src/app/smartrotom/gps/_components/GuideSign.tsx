"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Maneuver, RoadShield, type ManeuverKind } from "@/components/smartrotom/vial"
import type { TripStep } from "@/services/mcef/roads/trip"
import { useDistance } from "../_hooks/useDistance"
import type { GuideLine } from "../_utils/guide"

/**
 * The sign of a running trip, as the ones that hang over the roads: the distance, what to do and the road to take,
 * with the step after it hanging below. Off the road, closed or without a way it turns into a warning sign.
 */
export function GuideSign({ line, name, arms, then, wayBack, onFoot }: {
  line: GuideLine
  name: string
  /** The roundabout ahead, drawn as it is built. */
  arms?: TripStep["arms"]
  then?: (TripStep & { gap: number }) | null
  /** Where the road is, for a driver who has left it. */
  wayBack?: string | null
  /** Metres left on foot. */
  onFoot?: number | null
}) {
  const t = useTranslations("gps")
  const distance = useDistance()
  const order = (kind: Exclude<ManeuverKind, "walk">, exit?: number) => {
    if (kind === "roundabout") return exit ? t("step.roundaboutExit", { exit }) : t("step.roundabout")
    if (kind === "arrive") return t("step.arrive", { place: name })
    return kind === "depart" ? t("step.depart") : t(`step.${kind}`)
  }

  let look: "road" | "walk" | "arrived" | "care" = "road"
  let sign: ManeuverKind = "straight"
  let title: string
  let body = ""
  if (line.kind === "maneuver") {
    sign = line.maneuver
    title = line.distance === undefined ? order(line.maneuver, line.exit) : line.distance > 0 ? distance(line.distance) : t("guide.now")
    body = line.distance === undefined ? "" : order(line.maneuver, line.exit)
  } else if (line.kind === "ready") {
    title = t("guide.ready")
  } else if (line.kind === "walk") {
    look = sign = "walk"
    title = onFoot ? distance(onFoot) : t("guide.walk")
    body = t("step.walk")
  } else if (line.kind === "arrived") {
    look = "arrived"
    sign = "arrive"
    title = t("guide.arrived")
    body = name
  } else {
    look = "care"
    sign = "turnAround"
    title = t(`guide.${line.state}`)
    body = line.state === "offRoad" && wayBack ? wayBack : t(`guide.${line.state}Body`)
  }
  const road = line.kind === "maneuver" ? line.road : undefined
  const toward = line.kind === "maneuver" ? line.toward : undefined
  return (
    <div className="gp-guide">
      <section className="gp-sign" data-look={look} data-words={line.kind === "maneuver" && line.distance !== undefined ? undefined : true} aria-live="polite" aria-label={t("active.title")}>
        <div className="gp-sign-turn">
          <Maneuver kind={sign} arms={arms} />
        </div>
        <div className="gp-sign-text">
          <b>{title}</b>
          {body ? <span>{body}</span> : null}
          {road || toward ? (
            <span className="gp-sign-road">
              {road ? <RoadShield code={road} /> : null}
              {toward}
            </span>
          ) : null}
        </div>
      </section>
      {then && line.kind === "maneuver" ? (
        <section className="gp-then">
          <span>{t("guide.then")}</span>
          <i>
            <Maneuver kind={then.kind} arms={then.arms} />
          </i>
          <b>{t("guide.after", { order: order(then.kind, then.exit), distance: distance(then.gap) })}</b>
        </section>
      ) : null}
    </div>
  )
}
