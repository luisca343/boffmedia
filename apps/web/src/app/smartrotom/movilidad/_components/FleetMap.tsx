"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { ServiceFrame } from "@/services/mcef/mcefApi"
import { modelName, RoadMap, type MapPin, type Plan, type PlanPoint } from "@/components/smartrotom/vial"
import { useDistance } from "@/app/smartrotom/garaje/_hooks/useDistance"
import { useMapLabels } from "@/app/smartrotom/garaje/_hooks/useMapLabels"
import type { FleetEntry } from "@/app/smartrotom/garaje/_types/fleet"
import { parkingSites, splitBay } from "@/app/smartrotom/garaje/_utils/service"
import { FLEET_ROOM } from "../_utils/layout"
import type { RentalPoint } from "../_utils/rental"

const initialOf = (model: string) => modelName(model).short.charAt(0).toLocaleUpperCase()

export type FleetMapMode = "sheet" | "parking" | "tow"

/**
 * Where everything of the player's is. Parking brings the car parks in and the tow brings the truck and where it goes;
 * a rental shows the points that take it back. Only what the server placed has a pin, and the truck's route is not
 * published, so none is drawn.
 */
export function FleetMap({
  fleet,
  selected,
  frame,
  mode,
  points,
  plan,
  player,
  night,
  onSelect,
}: {
  fleet: readonly FleetEntry[]
  selected: FleetEntry | null
  frame: ServiceFrame | null
  mode: FleetMapMode
  /** The rental points, with a rental on screen. */
  points: readonly RentalPoint[]
  plan: Plan | null
  player: PlanPoint | null
  night: boolean
  onSelect: (key: string) => void
}) {
  const t = useTranslations("garaje.map")
  const tm = useTranslations("movil")
  const labels = useMapLabels()
  const distance = useDistance()
  const job = mode === "tow" ? frame?.job : undefined
  const sites = frame && mode !== "sheet" ? parkingSites(frame.bays) : []
  const target = job?.tow ? sites.find((s) => s.site === splitBay(job.destination).site) : undefined
  const marks = mode === "parking" ? sites : target ? [target] : []
  const position = selected?.vehicle?.position
  const truck = job?.x !== undefined && job.z !== undefined ? { x: job.x, z: job.z } : null

  const pins: MapPin[] = [
    ...points.map((p): MapPin => ({ id: `point:${p.id}`, at: p, text: "A", tone: "neutral", label: tm("rent.pointLabel", { name: p.name }) })),
    ...marks.map((s): MapPin => ({ id: `site:${s.site}`, at: { x: s.x, z: s.z }, text: "P", tone: s.free > 0 || s.parked ? "free" : "neutral", active: s === target, label: t("site", { name: s.name }) })),
    ...fleet.flatMap((e): MapPin[] => {
      const at = e.vehicle?.position
      // On the truck it is no longer where it was last seen.
      if (!at || (e === selected && job?.loaded)) return []
      return [{ id: e.key, at, text: initialOf(e.model), tone: e === selected ? "mine" : "neutral", active: e === selected, label: e.model }]
    }),
    ...(truck && selected ? [{ id: "truck", at: truck, text: job?.loaded ? initialOf(selected.model) : t("truckMark"), tone: job?.loaded ? "mine" : "work", active: true, label: t("truck") } satisfies MapPin] : []),
  ]

  // Frame what matters now: the truck and what it heads for, the nearest car parks, or the vehicle and who looks for it.
  const you = player ? [player] : []
  const own = position ? [position] : []
  const near = mode === "parking" ? sites.slice(0, 3).map((s) => ({ x: s.x, z: s.z })) : target ? [{ x: target.x, z: target.z }] : []
  const focus = truck ? [truck, ...(job?.loaded ? near : own.length ? own : near)] : points.length > 0 ? [...points.slice(0, 2), ...you] : [...near, ...own, ...you]

  return (
    <RoadMap
      // A new frame for each vehicle and for each thing done with it.
      key={`${selected?.key ?? "none"}:${mode}:${points.length > 0}`}
      plan={plan}
      skin={night ? "gps-night" : "gps-day"}
      focus={focus.length > 0 ? focus : (plan?.places ?? [])}
      maxScale={0.85}
      insets={FLEET_ROOM}
      pins={pins}
      player={player}
      onPin={(id) => (fleet.some((e) => e.key === id) ? onSelect(id) : undefined)}
      labels={labels}
      formatDistance={distance}
    />
  )
}
