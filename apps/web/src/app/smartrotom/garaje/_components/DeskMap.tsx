"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { ServiceFrame } from "@/services/mcef/mcefApi"
import { RoadMap, Stages, type MapPin, type Plan, type PlanPoint } from "@/components/smartrotom/vial"
import { useDistance } from "../_hooks/useDistance"
import { useMapLabels } from "../_hooks/useMapLabels"
import type { FleetEntry } from "../_types/fleet"
import { arrival, clock, parkingSites, phaseOf, splitBay, TOW_STAGES, towStage, type ServiceJob } from "../_utils/service"

/** What the truck is doing, over the map: the phase, when it arrives and the stage of the tow. */
function JobBanner({ job }: { job: ServiceJob }) {
  const t = useTranslations("garaje.tow")
  const stage = towStage(job)
  const eta = arrival(job)
  return (
    <section className="gj-job">
      <div>
        <h2 aria-live="polite">{t(`phase.${phaseOf(job) ?? "unknown"}`)}</h2>
        {eta !== null ? (
          <p>
            <span className="sr-only">{t("arrives", { time: clock(eta) })}</span>
            <span aria-hidden>{clock(eta)}</span>
          </p>
        ) : null}
      </div>
      {stage !== null ? <Stages label={t("stages.label")} current={stage} stages={TOW_STAGES.map((id) => ({ id, title: t(`stages.${id}`) }))} /> : null}
    </section>
  )
}

/**
 * The stage while the panel is about places: the car parks, or the truck on its way. It pins the vehicle, the truck
 * and the car park only where the server gave a position; the truck's route is not published, so none is drawn.
 */
export function DeskMap({ entry, index, frame, plan, player, mode }: { entry: FleetEntry; index: number; frame: ServiceFrame; plan: Plan | null; player: PlanPoint | null; mode: "parking" | "tow" }) {
  const t = useTranslations("garaje.map")
  const labels = useMapLabels()
  const distance = useDistance()
  const { job } = frame
  const sites = parkingSites(frame.bays)
  const pins: MapPin[] = []

  const position = entry.vehicle?.position
  const target = job?.tow ? sites.find((s) => s.site === splitBay(job.destination).site) : undefined
  const marks = mode === "parking" ? sites : target ? [target] : []
  for (const site of marks) {
    pins.push({ id: site.site, at: { x: site.x, z: site.z }, text: "P", tone: site.free > 0 || site.parked ? "free" : "neutral", active: site === target, label: t("site", { name: site.name }) })
  }
  if (position && !job?.loaded) pins.push({ id: entry.key, at: position, text: String(index + 1), tone: "mine", active: true, label: entry.model })
  const truck = mode === "tow" && job?.x !== undefined && job.z !== undefined ? { x: job.x, z: job.z } : null
  if (truck) pins.push({ id: "truck", at: truck, text: job?.loaded ? String(index + 1) : t("truckMark"), tone: job?.loaded ? "mine" : "neutral", active: true, label: t("truck") })

  // Frame what matters now: the truck and what it heads for, or the nearest car parks around the player.
  const near = mode === "parking" ? sites.slice(0, 3).map((s) => ({ x: s.x, z: s.z })) : target ? [{ x: target.x, z: target.z }] : []
  const focus = truck ? [truck, ...(job?.loaded ? near : position ? [position] : near)] : [...near, ...(position ? [position] : []), ...(player ? [player] : [])]

  return (
    <div className="gj-stage gj-stage-map">
      <RoadMap plan={plan} skin="garaje" focus={focus} maxScale={0.8} insets={{ top: mode === "tow" ? 190 : 80, right: 90, bottom: 80, left: 80 }} pins={pins} player={player} labels={labels} formatDistance={distance} />
      {mode === "tow" && job ? <JobBanner job={job} /> : null}
    </div>
  )
}
