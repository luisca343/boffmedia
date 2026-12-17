"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { Insets, MapLink, MapNode } from "../_types/map"
import { useElementSize, useMediaQuery } from "../_hooks/useLayout"
import type { GpsState } from "../_hooks/useGps"
import { gpsErrorKey } from "../_utils/errors"
import { destinationPoint, previewSeconds, routeLine } from "../_utils/route"
import { DestinationsPanel } from "./DestinationsPanel"
import { GuidePanel } from "./GuidePanel"
import { MapCanvas } from "./MapCanvas"
import { RoutePreview } from "./RoutePreview"
import { GpCompass, GpGarageLink, GpIconButton, GpRouteSummary } from "./ui"
import { GpsBoard } from "./GpsBoard"

const NARROW = "(max-width: 759px)"
const GARAGE_PATH = "/smartrotom/garaje"

/**
 * The GPS surface once the game answers: the plan fills the area, the destinations float at the
 * left, the route summary or the live guide sits at the bottom right. Below 760 px the list and the
 * map take turns; choosing a destination shows the map with its summary, and the search survives.
 */
export function GpsWorkspace({ gps }: { gps: GpsState }) {
  const t = useTranslations("gps")
  const router = useRouter()
  const areaRef = React.useRef<HTMLDivElement>(null)
  const size = useElementSize(areaRef)
  const narrow = useMediaQuery(NARROW)
  const [view, setView] = React.useState<"list" | "map">("list")
  const [query, setQuery] = React.useState("")

  const selectedEntry = gps.entries.find((e) => e.key === gps.selectedKey) ?? null
  const selectedLabel = selectedEntry?.name ?? gps.preview?.data.destination.label ?? gps.active?.destination.label ?? ""
  const summaryVisible = gps.selectedKey !== null || gps.active !== null

  const links: MapLink[] = React.useMemo(
    () => (gps.network ? gps.network.links.map((l) => ({ path: l.path, closed: l.closed, broken: l.broken })) : []),
    [gps.network],
  )
  // Only advertised names reach the drawing: a hidden crossing is drawn as plain road, never labelled.
  const nodes: MapNode[] = React.useMemo(
    () =>
      gps.network
        ? gps.network.nodes
            .filter((n) => n.advertised && n.label.trim() !== "")
            .map((n) => ({ x: n.cell.x, z: n.cell.z, label: n.label }))
        : [],
    [gps.network],
  )

  const preview = gps.preview?.data ?? null
  // A chosen route wins; otherwise the live trip's remaining path (contract v1.1) is drawn, when Teras sends it.
  const route = preview ? routeLine(preview) : gps.active?.path
  const destination = preview ? destinationPoint(preview) : gps.active?.target
  const origin = gps.position ? { x: gps.position.x, z: gps.position.z } : undefined

  const insets: Insets = narrow
    ? { top: 72, right: 16, bottom: summaryVisible ? 250 : 16, left: 16 }
    : { top: 24, right: 96, bottom: summaryVisible ? 140 : 24, left: 422 }

  const choose = (id: string) => {
    const entry = gps.entries.find((e) => e.id === id)
    if (!entry) return
    if (narrow) setView("map")
    void gps.choose(entry)
  }

  const failure = gps.previewError ?? gps.startError
  let summary: React.ReactNode = null
  if (gps.selectedKey !== null && gps.previewing) {
    summary = (
      <GpRouteSummary items={[{ label: t("route.destination"), value: selectedLabel }]}>
        <p className="text-[0.9375rem]">{t("route.calculating")}</p>
      </GpRouteSummary>
    )
  } else if (gps.selectedKey !== null && preview) {
    summary = (
      <RoutePreview
        destinationLabel={preview.destination.label}
        distanceBlocks={preview.distance}
        seconds={previewSeconds(preview.distance)}
        fromLabel={preview.from || undefined}
        note={preview.walk ? t("route.walk", { count: Math.round(preview.walk.distance) }) : undefined}
        error={gps.startError ? t(gpsErrorKey(gps.startError)) : undefined}
        starting={gps.starting}
        onStart={() => void gps.start()}
        onClose={gps.clearSelection}
      />
    )
  } else if (gps.selectedKey !== null && failure !== null) {
    summary = (
      <GpRouteSummary items={[{ label: t("route.destination"), value: selectedLabel }]}>
        <div className="flex items-center gap-3">
          <p role="alert" className="flex-1 text-[0.9375rem] font-semibold">
            {t(gpsErrorKey(failure))}
          </p>
          <GpIconButton label={t("route.close")} onClick={gps.clearSelection}>
            <span aria-hidden className="text-[1.25rem] leading-none">
              ×
            </span>
          </GpIconButton>
        </div>
      </GpRouteSummary>
    )
  } else if (gps.active) {
    summary = (
      <GuidePanel
        destinationLabel={gps.active.destination.label}
        guide={gps.active.guide}
        stopping={gps.stopping}
        onStop={() => void gps.stop()}
        error={gps.routeError ? t(gpsErrorKey(gps.routeError)) : undefined}
      />
    )
  }

  const toggle = narrow ? (
    <button
      type="button"
      onClick={() => setView((v) => (v === "list" ? "map" : "list"))}
      className="rounded-full bg-gp-paper px-4 py-2 font-bold text-gp-ink shadow-[0_8px_20px_-10px_rgb(24_55_74/0.6)]"
    >
      {view === "list" ? t("map.show") : t("destinations.show")}
    </button>
  ) : undefined

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">{t("title")}</h1>
      <GpsBoard
        areaRef={areaRef}
        narrow={narrow}
        view={view}
        map={
          <MapCanvas
            viewport={{ width: size.width || 960, height: size.height || 600 }}
            insets={insets}
            links={links}
            nodes={nodes}
            route={route}
            origin={origin}
            destination={destination}
            label={t("map.label")}
            labels={{ origin: t("map.origin"), destination: t("map.destination"), cut: t("map.cut"), closed: t("map.closed") }}
            destinationLabel={selectedLabel || undefined}
          />
        }
        notices={
          <>
            {gps.networkError ? (
              <div role="alert" className="flex flex-wrap items-center gap-2 rounded-[16px] bg-gp-paper p-3 text-[0.9375rem] text-gp-ink shadow-[0_8px_20px_-10px_rgb(24_55_74/0.5)]">
                {t(gpsErrorKey(gps.networkError))}
                <button type="button" onClick={() => void gps.reloadNetwork()} className="font-semibold underline">
                  {t("network.retry")}
                </button>
              </div>
            ) : !gps.network ? (
              <p role="status" className="rounded-[16px] bg-gp-paper p-3 text-[0.9375rem] text-gp-ink">
                {t("destinations.loading")}
              </p>
            ) : null}
            {gps.positionFailed ? <p className="rounded-[16px] bg-gp-paper p-3 text-[0.875rem] text-gp-ink">{t("position.missing")}</p> : null}
          </>
        }
        panel={
          <DestinationsPanel
            destinations={gps.entries}
            selectedId={selectedEntry?.id ?? null}
            onSelect={choose}
            query={query}
            onQueryChange={setQuery}
            footer={<GpGarageLink label={t("backGarage")} onClick={() => router.push(GARAGE_PATH)} />}
            className={
              narrow
                ? "flex min-h-0 w-full flex-1 flex-col gap-4 rounded-[29px] bg-gp-paper p-6 text-gp-ink shadow-[0_18px_40px_-18px_rgb(24_55_74/0.55)]"
                : undefined
            }
          />
        }
        summary={summary}
        compass={<GpCompass label={t("map.north")} />}
        toggle={toggle}
      />
    </div>
  )
}
