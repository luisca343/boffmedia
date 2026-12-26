"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { between, pairs, placeNear, RoadMap, toPlan, type PlanPoint, type Size } from "@/components/smartrotom/vial"
import { linkCode } from "@/services/mcef/roads/codes"
import { nearestRoad } from "@/services/mcef/roads/guide"
import { compassTo, tripSteps, type Compass } from "@/services/mcef/roads/trip"
import type { GpsState } from "../_hooks/useGps"
import { useDistance } from "../_hooks/useDistance"
import { gpsErrorKey } from "../_utils/errors"
import { guideLine } from "../_utils/guide"
import { headingOf, routeLine, stepAfter } from "../_utils/route"
import { DestinationsSheet } from "./DestinationsSheet"
import { GpsCard } from "./GpsCard"
import { GuideSign } from "./GuideSign"
import { RouteSheet, type RouteFailure } from "./RouteSheet"
import { TripBar } from "./TripBar"
import { GpIcon } from "./ui"

/** The nearest open road, for someone who is not on one. */
type WayBack = { road: string | null; distance: number; compass: Compass }

type Layout = "wide" | "game" | "phone"
/** The same steps as gps.css: what the sheets cover decides where the map has room. */
const layoutOf = ({ width, height }: Size): Layout => (width <= 720 ? "phone" : height <= 560 ? "game" : "wide")

const LIST_ROOM = (s: Size) => ({ wide: { left: 412, right: 40, top: 30, bottom: 30 }, game: { left: 310, right: 60, top: 24, bottom: 24 }, phone: { left: 24, right: 60, top: 40, bottom: s.height * 0.62 + 36 } })[layoutOf(s)]
const ROUTE_ROOM = (s: Size) => ({ wide: { left: 470, right: 120, top: 90, bottom: 80 }, game: { left: 330, right: 110, top: 50, bottom: 40 }, phone: { left: 40, right: 80, top: 60, bottom: s.height * 0.56 + 24 } })[layoutOf(s)]
const TRIP_ROOM = (s: Size) => ({ wide: { left: 20, right: 20, top: 120, bottom: 20 }, game: { left: 120, right: 20, top: 40, bottom: 20 }, phone: { left: 20, right: 20, top: 220, bottom: 110 } })[layoutOf(s)]

/** On a small screen the whole world would be a tangle: the list opens on what lies around the player. */
const AROUND = 2600
/** Closer than this to the manoeuvre the map comes down to show it. */
const CLOSE = 250

/**
 * The GPS over its map, from the session it is handed: the list, the way to a place or the sign of the running trip.
 * It reads nothing from the game itself, so the catalogue shows the very same screens.
 */
export function GpsView({ gps, night, onNightChange, onGarage }: { gps: GpsState; night: boolean; onNightChange: (night: boolean) => void; onGarage: () => void }) {
  const t = useTranslations("gps")
  const distance = useDistance()
  const [query, setQuery] = React.useState("")
  const [browsing, setBrowsing] = React.useState(false)

  const { network, here, active } = gps
  const plan = React.useMemo(() => (network ? toPlan(network) : null), [network])
  const labels = React.useMemo(() => ({ map: t("map.label"), player: t("map.player"), zoomIn: t("map.zoomIn"), zoomOut: t("map.zoomOut"), centre: t("map.centre") }), [t])

  const chosen = gps.destinations.find((d) => d.key === gps.selectedKey) ?? null
  const preview = gps.preview?.data ?? null
  const down = gps.capability === "ready" && !network && gps.networkError !== null
  const phase = gps.capability !== "ready" || down ? "card" : gps.selectedKey !== null ? "route" : active && !browsing ? "trip" : "list"

  const name = phase === "trip" ? (active?.destination.label ?? "") : (preview?.destination.label ?? chosen?.name ?? "")
  const planned = React.useMemo(() => (preview ? routeLine(preview) : null), [preview])
  const plannedSteps = React.useMemo(() => (network && preview ? tripSteps(network, preview.path, preview.destination.label) : null), [network, preview])
  const ahead = React.useMemo(() => (active?.path && active.path.length >= 2 ? pairs(active.path) : null), [active?.path])
  const aheadSteps = React.useMemo(() => (network && active?.path ? tripSteps(network, active.path, active.destination.label) : null), [network, active])

  const line = active ? guideLine(active.guide) : null
  const driving = line?.kind === "maneuver" || line?.kind === "ready"
  const you = phase === "trip" && driving ? (ahead?.[0] ?? here) : here
  const heading = phase === "trip" && ahead && driving ? headingOf(ahead) : undefined
  const goal =
    phase === "route"
      ? planned && planned.length > 0
        ? { at: planned[planned.length - 1], name }
        : chosen?.at
          ? { at: chosen.at, name }
          : null
      : phase === "trip" && active?.target
        ? { at: active.target, name }
        : null

  // A start the game refused because the world changed drops the preview: that is a failure of the route too.
  const failed = gps.previewError ?? (gps.preview === null ? gps.startError : null)
  const lost = failed === "off_road" || (failed === null && active?.guide.state === "offRoad")
  const wayBack = React.useMemo((): WayBack | null => {
    if (!network || !here || !lost) return null
    const fix = nearestRoad(network, here, true)
    return fix ? { road: linkCode(network, fix.link), distance: fix.distance, compass: compassTo(here, fix) } : null
  }, [network, here, lost])
  const roadAt = wayBack ? { road: wayBack.road ?? "", distance: distance(wayBack.distance), compass: t(`compass.${wayBack.compass}`) } : null

  const next = active && line?.kind === "maneuver" ? stepAfter(aheadSteps, active.guide) : null
  const then = next && active?.guide.distance !== undefined ? { ...next, gap: next.at - active.guide.distance } : null
  const arms = line?.kind === "maneuver" && line.maneuver === "roundabout" ? aheadSteps?.find((s) => s.kind === "roundabout")?.arms : undefined

  const near = active?.guide.distance !== undefined && active.guide.distance < CLOSE
  const scale = phase === "trip" ? (driving ? (near ? 0.95 : 0.42) : 0.55) : 0.4
  const places = plan?.places ?? []
  const listFocus = (size: Size): PlanPoint[] => {
    const around = here && layoutOf(size) !== "wide" ? places.filter((p) => between(p, here) <= AROUND) : []
    return around.length > 1 && here ? [here, ...around] : [...places]
  }
  // The driver sits a little behind the middle, so there is more road ahead than behind.
  const lead = heading === undefined ? 0 : 110 / scale
  const tripFocus = you ? [{ x: you.x + Math.cos(((heading ?? 0) * Math.PI) / 180) * lead, z: you.z + Math.sin(((heading ?? 0) * Math.PI) / 180) * lead }] : (ahead ?? places)
  const routeFocus = planned && planned.length > 1 ? planned : [here, chosen?.at].filter((p) => p != null)

  const failure: RouteFailure | undefined = failed
    ? failed === "unreachable"
      ? { sign: "cut", title: t("route.cutTitle"), body: t(gpsErrorKey(failed)), retry: false }
      : failed === "off_road" && roadAt
        ? { sign: "walk", title: t("route.offRoadTitle"), body: roadAt.road ? t("route.offRoadBody", roadAt) : t("route.offRoadBodyPlain", roadAt), retry: true }
        : { title: t("route.failedTitle"), body: t(gpsErrorKey(failed)), retry: failed !== "no_access" && failed !== "unknown_vehicle" }
    : undefined
  const from = here ? placeNear(plan, here, 600) : null

  return (
    <div className="gp-root" data-theme={night ? "night" : "day"} data-phase={phase}>
      <h1 className="sr-only">{t("title")}</h1>
      <RoadMap
        // A new frame for each screen: the zoom of the list means nothing on the way.
        key={`${phase}:${gps.selectedKey ?? ""}`}
        plan={plan}
        skin={night ? "gps-night" : "gps-day"}
        focus={phase === "route" && routeFocus.length > 0 ? routeFocus : phase === "trip" ? tripFocus : listFocus}
        insets={phase === "route" ? ROUTE_ROOM : phase === "trip" ? TRIP_ROOM : phase === "list" ? LIST_ROOM : undefined}
        maxScale={scale}
        player={you}
        heading={heading}
        route={phase === "route" ? (planned ?? undefined) : phase === "trip" ? (ahead ?? undefined) : undefined}
        goal={goal}
        labels={labels}
        controls={phase !== "card"}
        formatDistance={distance}
      />

      {phase === "list" ? (
        <DestinationsSheet
          destinations={gps.destinations}
          plan={plan}
          loading={!network}
          notice={gps.positionFailed ? t("position.missing") : undefined}
          query={query}
          onQueryChange={setQuery}
          onChoose={(d) => void gps.choose(d)}
          onGarage={onGarage}
          onBackToTrip={active ? () => setBrowsing(false) : undefined}
        />
      ) : null}

      {phase === "route" ? (
        <RouteSheet
          name={name}
          from={from}
          preview={preview}
          steps={plannedSteps}
          failure={failure}
          startError={gps.startError ? t(gpsErrorKey(gps.startError)) : undefined}
          starting={gps.starting}
          onStart={() => void gps.start()}
          onRetry={() => (chosen ? void gps.choose(chosen) : gps.clearSelection())}
          onBack={gps.clearSelection}
        />
      ) : null}

      {phase === "trip" && active && line ? (
        <>
          <GuideSign line={line} name={name} arms={arms} then={then} wayBack={roadAt ? (roadAt.road ? t("guide.wayBackRoad", roadAt) : t("guide.wayBack", roadAt)) : null} onFoot={here && active.target ? between(here, active.target) : null} />
          <TripBar
            name={name}
            remaining={driving ? active.guide.remaining : undefined}
            arrived={line.kind === "arrived"}
            stopping={gps.stopping}
            error={gps.routeError ? t(gpsErrorKey(gps.routeError)) : undefined}
            onStop={() => void gps.stop()}
          />
        </>
      ) : null}

      {gps.capability === "checking" ? <GpsCard title={t("checking")} /> : null}
      {gps.capability === "unsupported" ? <GpsCard title={t("unsupported.title")} body={t("unsupported.body")} action={t("unsupported.action")} onAction={onGarage} /> : null}
      {down ? <GpsCard title={t("network.downTitle")} body={t("network.downBody")} action={t("network.retry")} onAction={() => void gps.reloadNetwork()} /> : null}

      <div className="gp-corner">
        <button type="button" aria-label={night ? t("map.useDay") : t("map.useNight")} onClick={() => onNightChange(!night)}>
          <GpIcon name={night ? "day" : "night"} />
        </button>
        {phase === "trip" ? (
          <button
            type="button"
            aria-label={t("active.other")}
            onClick={() => {
              setQuery("")
              setBrowsing(true)
            }}
          >
            <GpIcon name="search" />
          </button>
        ) : null}
      </div>
    </div>
  )
}
