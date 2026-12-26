"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Maneuver, RoadShield } from "@/components/smartrotom/vial"
import type { RoadPreview } from "@/services/mcef/mcefApi"
import { mainRoad, type TripStep } from "@/services/mcef/roads/trip"
import { useDistance } from "../_hooks/useDistance"
import { travelTime } from "../_utils/route"
import { GpButton, GpIcon } from "./ui"

export type RouteFailure = { sign?: "cut" | "walk"; title: string; body: string; /** Trying again can help. */ retry: boolean }

/**
 * The way to the chosen place before setting off: the time, the distance and the steps the sign will give. When the
 * network the phone holds cannot follow the path, the totals stand on their own. A failure says what it is and what
 * can be done about it.
 */
export function RouteSheet({
  name,
  from,
  preview,
  steps,
  failure,
  startError,
  starting = false,
  onStart,
  onRetry,
  onBack,
}: {
  name: string
  from: string | null
  /** Null while the game works it out. */
  preview: RoadPreview | null
  steps: readonly TripStep[] | null
  failure?: RouteFailure
  startError?: string
  starting?: boolean
  onStart: () => void
  onRetry: () => void
  onBack: () => void
}) {
  const t = useTranslations("gps")
  const distance = useDistance()
  const road = steps ? mainRoad(steps) : null
  const time = preview ? travelTime(preview.distance) : null
  const order = (step: TripStep) => {
    if (step.kind === "roundabout") return step.exit ? t("step.roundaboutExit", { exit: step.exit }) : t("step.roundabout")
    if (step.kind === "arrive") return t("step.arrive", { place: name })
    if (step.kind === "depart") return from ? t("step.departFrom", { place: from }) : t("step.depart")
    return t(`step.${step.kind}`)
  }
  return (
    <aside className="gp-sheet" aria-label={t("route.title")}>
      <div className="gp-goal">
        <button type="button" aria-label={t("route.change")} onClick={onBack}>
          <GpIcon name="back" />
        </button>
        <div>
          <h2>{name}</h2>
          <p>{from ? t("route.from", { place: from }) : t("route.fromHere")}</p>
        </div>
      </div>
      {failure ? (
        <div className="gp-stop" role="alert">
          {failure.sign === "cut" ? <span aria-hidden className="gp-no-entry" /> : null}
          {failure.sign === "walk" ? (
            <span className="gp-walk">
              <Maneuver kind="walk" />
            </span>
          ) : null}
          <h3>{failure.title}</h3>
          <p>{failure.body}</p>
          <GpButton onClick={failure.retry ? onRetry : onBack}>{failure.retry ? t("network.retry") : t("route.other")}</GpButton>
        </div>
      ) : !preview || !time ? (
        <p role="status" className="gp-empty">
          {t("route.calculating")}
        </p>
      ) : (
        <>
          <div className="gp-total">
            <b>{t(`units.${time.unit}`, { value: time.value })}</b>
            <span>{distance(preview.distance)}</span>
            {road ? <span>{t("route.by", { road })}</span> : null}
          </div>
          <ol className="gp-steps">
            {steps?.map((step, i) => (
              <li key={i}>
                <span className="gp-turn">
                  <Maneuver kind={step.kind} arms={step.arms} />
                </span>
                <span className="gp-step-text">
                  <b>{order(step)}</b>
                  {step.kind === "arrive" ? null : (
                    <small>
                      {step.code ? <RoadShield code={step.code} /> : null}
                      {step.toward ? t("step.toward", { place: step.toward }) : null}
                    </small>
                  )}
                </span>
                {step.run > 0 ? <span className="gp-far">{distance(step.run)}</span> : null}
              </li>
            ))}
            {preview.walk && preview.walk.distance > 0 ? (
              <li>
                <span className="gp-turn">
                  <Maneuver kind="walk" />
                </span>
                <span className="gp-step-text">
                  <b>{t("step.walk")}</b>
                </span>
                <span className="gp-far">{distance(preview.walk.distance)}</span>
              </li>
            ) : null}
          </ol>
          <div className="gp-foot">
            {startError ? <p role="alert">{startError}</p> : null}
            <GpButton wide loading={starting} onClick={onStart}>
              <GpIcon name="start" solid />
              {starting ? t("route.starting") : t("route.start")}
            </GpButton>
          </div>
        </>
      )}
    </aside>
  )
}
