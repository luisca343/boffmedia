"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Button, SelectField, Tag, Why } from "@/app/smartrotom/gobierno/_components/boletin"
import { GpManeuverIcon } from "@/app/smartrotom/gps/_components/ui/icons"
import { planTrip, type Trip, type TripPlan } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { FIT, pointAlong, type Viewport } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { ViewFrame } from "../ui/ViewFrame"
import { ViariaStatus } from "../ui/ViariaStatus"
import { PlanoMap } from "../plano/PlanoMap"

export interface GpsViewState {
  from: string | null
  to: string | null
  /** Index of the selected step, 0 is the first manoeuvre. */
  step: number
  /** Network version the itinerary was last accepted on. A different version marks the trip as invalidated. */
  plannedVersion: number | null
  /** The view of the route map. Omitted = the whole network, fitted. */
  viewport?: Viewport
}

export const initialGpsState: GpsViewState = { from: null, to: null, step: 0, plannedVersion: null }

type GlyphKind = "straight" | "left" | "right" | "turnAround" | "roundabout" | "arrive"
const GLYPH: Record<string, GlyphKind> = { straight: "straight", left: "left", right: "right", turnAround: "turnAround", roundabout: "roundabout", arrive: "arrive", junction: "straight" }

/** The route of the driver's guide. The colour of the route is the GPS violet, as on the 84. */
const ROUTE_VIOLET = "#6134cf"

export interface GpsViewProps {
  net: Network
  state: GpsViewState
  onChange: (state: GpsViewState) => void
  idPrefix: string
  /** `public` is the driver's guide: no jumps into the administration. */
  audience?: "operator" | "public"
  onRecalculate?: () => void
  onJump?: (target: "plan" | "incidents" | "works", segmentId: string) => void
  /** Opens the plan of the network. Omitted = no control. */
  onOpenPlan?: () => void
}

/**
 * Vista GPS of Gobierno: the driver's view of the itinerary on the plan, with the next manoeuvre over the map, the
 * itinerary by segments and the operator's jumps. Names come only from the Roads guide (`planTrip` reads `maneuver`,
 * `placeName` and `roundaboutExit`), so a hidden junction never reaches this view. The HUD card is scoped with
 * `gp-app`: the GPS tokens stay inside it and the rest of the view keeps Gobierno's. The only speed shown is the
 * requested limit of the road, labelled as such: this view simulates no telemetry.
 */
export function GpsView(p: GpsViewProps) {
  const t = useTranslations("boletin.viaria.gps")
  const audience = p.audience ?? "operator"
  const set = (patch: Partial<GpsViewState>) => p.onChange({ ...p.state, ...patch })
  const nodes = audience === "public" ? p.net.nodes.filter((n) => n.advertised) : p.net.nodes
  const lengthOf = (segmentId: string) => p.net.segments.find((s) => s.id === segmentId)?.length ?? 0
  const roadOf = (segmentId: string) => {
    const seg = p.net.segments.find((s) => s.id === segmentId)
    return p.net.roads.find((r) => r.id === seg?.roadId)
  }

  const plan: TripPlan | null = p.state.from && p.state.to ? planTrip(p.net, p.state.from, p.state.to) : null
  const invalidated = p.state.plannedVersion !== null && p.state.plannedVersion !== p.net.version
  const trip: Trip | null = plan?.state === "ready" ? plan.trip : null
  const last = trip ? trip.steps.length - 1 : 0
  const k = trip ? Math.min(Math.max(0, p.state.step), last) : 0
  const segmentAt = trip ? trip.segmentIds[k] : undefined
  const limit = segmentAt ? (roadOf(segmentAt)?.requestedSpeed ?? null) : null
  const viewport = p.state.viewport ?? FIT
  const driver = trip && segmentAt ? driverAt(p.net, trip, k, segmentAt) : null

  const header = (
    <>
      <Tag tone="pend">{t("simulation")} · v{p.net.version}</Tag>
      <span className="gb-grow" />
      {p.onOpenPlan ? <Button size="sm" onClick={p.onOpenPlan}>{t("openPlan")}</Button> : null}
    </>
  )

  const inspector = (
    <div className="flex flex-col gap-5">
      <div>
        <p className="kick" style={{ margin: 0 }}>{t("routeKicker")}</p>
        <h2 className="h2" style={{ margin: "4px 0 0" }}>{t("routeTitle")}</h2>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3">
        <SelectField label={t("origin")} value={p.state.from ?? ""} onChange={(v) => set({ from: v || null, step: 0, plannedVersion: p.net.version })} options={[{ value: "", label: t("choose") }, ...nodes.map((n) => ({ value: n.id, label: n.name }))]} />
        <Button size="sm" aria-label={t("swap")} onClick={() => set({ from: p.state.to, to: p.state.from, step: 0, plannedVersion: p.net.version })} disabled={!p.state.from && !p.state.to}>
          ⇄
        </Button>
        <SelectField label={t("destination")} value={p.state.to ?? ""} onChange={(v) => set({ to: v || null, step: 0, plannedVersion: p.net.version })} options={[{ value: "", label: t("choose") }, ...nodes.map((n) => ({ value: n.id, label: n.name }))]} />
      </div>

      {invalidated ? (
        <div role="status" className="flex flex-col gap-2">
          <Why>{t("invalidated", { from: p.state.plannedVersion ?? 0, to: p.net.version })}</Why>
          {p.onRecalculate ? <Button onClick={p.onRecalculate}>{t("recalculate")}</Button> : null}
        </div>
      ) : null}

      {plan === null ? <Why>{t("state.choose")}</Why> : null}
      {plan?.state === "sameNode" ? <Why>{t("state.sameNode")}</Why> : null}
      {plan?.state === "unknown" ? <Why>{t("state.unknown")}</Why> : null}
      {plan?.state === "noRoute" ? <Why>{t("state.noRoute")}</Why> : null}

      {trip ? (
        <>
          <div className="flex flex-col gap-1" style={{ background: "var(--g)", borderLeft: "4px solid var(--live)", padding: "10px 14px" }}>
            <p className="flex justify-between gap-3" style={{ margin: 0 }}>
              <strong>{t("blocksTotal")}</strong>
              <span className="mono">{t("blocks", { count: trip.distance })}</span>
            </p>
            <p className="mut" style={{ margin: 0, fontSize: 14 }}>{t("routeSummary", { count: trip.segmentIds.length })}</p>
          </div>
          <section aria-labelledby={`${p.idPrefix}-itinerary`}>
            <h3 id={`${p.idPrefix}-itinerary`} className="h3" style={{ fontSize: 22, margin: "0 0 4px" }}>{t("indications")}</h3>
            <ol aria-label={t("itinerary")} style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {trip.steps.map((s, i) => (
                <li key={`${s.nodeId}-${i}`}>
                  <button
                    type="button"
                    aria-current={i === k ? "step" : undefined}
                    onClick={() => set({ step: i })}
                    className="flex w-full items-center justify-between gap-3 text-left"
                    style={{ padding: "11px 0", borderBottom: "1px solid var(--h2)", color: i === k ? "var(--live)" : undefined, fontWeight: i === k ? 700 : 500 }}
                  >
                    <span>{s.maneuver === "roundabout" && s.roundaboutExit !== null ? t("maneuver.roundaboutExit", { exit: s.roundaboutExit }) : t(`maneuver.${s.maneuver}`)}{s.placeName ? ` · ${s.placeName}` : ""}</span>
                    <span className="mono text-xs">{t("blocks", { count: cumulative(trip, lengthOf)[i + 1] ?? 0 })}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
          {audience === "operator" && segmentAt && p.onJump ? (
            <Button size="sm" onClick={() => p.onJump?.("plan", segmentAt)}>{t("jump.plan")}</Button>
          ) : null}
          <p className="text-xs" style={{ color: "var(--m)", margin: 0 }}>{t("noSpeed")}</p>
        </>
      ) : null}
    </div>
  )

  const body = trip && segmentAt ? (
    <>
      <PlanoMap
        net={p.net}
        // The speed limit sign stands top right: the plan keeps clear of its column.
        clearPx={{ right: 100 }}
        idPrefix={`${p.idPrefix}-map`}
        label={t("mapLabel")}
        selectedSegmentId={segmentAt}
        selectedNodeId={null}
        route={trip.segmentIds}
        alternative={[]}
        routeColour={ROUTE_VIOLET}
        driver={driver}
        layers={{ inventory: false, incidents: false, works: false }}
        viewport={viewport}
        onViewport={(next) => set({ viewport: next })}
        onSelectSegment={(id) => {
          const i = trip.segmentIds.indexOf(id)
          if (i >= 0) set({ step: i })
        }}
        onSelectNode={(id) => {
          const i = trip.steps.findIndex((s) => s.nodeId === id)
          if (i >= 0) set({ step: i })
        }}
      />
      <Hud
        net={p.net}
        trip={trip}
        k={k}
        cumulative={cumulative(trip, lengthOf)}
        road={roadOf(segmentAt)?.name ?? ""}
        idPrefix={p.idPrefix}
        destination={nodeName(p.net, trip.nodeIds.at(-1))}
      />
      {limit !== null ? <LimitSign value={limit} label={t("limitRequested")} /> : null}
    </>
  ) : (
    <div className="p-6">
      <p className="mut" style={{ margin: 0 }}>{t("state.choose")}</p>
    </div>
  )

  const footer = trip ? (
    <div className="flex items-center gap-3 py-2">
      <Button disabled={k === 0} onClick={() => set({ step: k - 1 })}>{t("previous")}</Button>
      <span className="mono" style={{ fontSize: 13 }}>{t("stepOf", { step: k + 1, total: trip.steps.length })}</span>
      <Button disabled={k >= last} onClick={() => set({ step: k + 1 })}>{t("next")}</Button>
    </div>
  ) : undefined

  // The operator's jumps from the route's current segment: the 84 keeps them in the bar, as the only actions.
  const bar = trip && segmentAt && audience === "operator" && p.onJump ? (
    <>
      <Button onClick={() => p.onJump?.("incidents", segmentAt)}>{t("jump.incidents")}</Button>
      <Button onClick={() => p.onJump?.("works", segmentAt)}>{t("jump.works")}</Button>
    </>
  ) : undefined

  return (
    <ViewFrame
      title={t("title")}
      sectionTitle={t("driverView")}
      header={header}
      body={body}
      footer={footer}
      inspector={inspector}
      bar={bar}
      inspectorLabel={t("routeTitle")}
      status={<ViariaStatus net={p.net} />}
    />
  )
}

/** Units kept clear at the foot of the map for the HUD card, so the card never covers the route's origin. */

/**
 * The decorative position of the driver: the start of the current step, the node the current segment leaves from.
 * The triangle points along the segment. There is no telemetry here, so this is the plan, not a fix.
 */
function driverAt(net: Network, trip: Trip, k: number, segmentId: string): { x: number; z: number; angle: number } | null {
  const node = net.nodes.find((n) => n.id === trip.nodeIds[k])
  const seg = net.segments.find((s) => s.id === segmentId)
  if (!node || !seg) return null
  const ahead = pointAlong(seg.samples, seg.from === node.id ? 20 : 80)
  const dx = (ahead?.x ?? node.at.x) - node.at.x
  const dz = (ahead?.z ?? node.at.z) - node.at.z
  return { x: node.at.x, z: node.at.z, angle: (Math.atan2(dx, -dz) * 180) / Math.PI }
}

/** Blocks walked before each node: the start is 0, and the node after step k is reached after `cum[k + 1]`. */
function cumulative(trip: Trip, lengthOf: (segmentId: string) => number): number[] {
  const cum = [0]
  for (const segmentId of trip.segmentIds) cum.push((cum.at(-1) ?? 0) + lengthOf(segmentId))
  return cum
}

function nodeName(net: Network, id: string | undefined): string {
  const node = net.nodes.find((n) => n.id === id)
  return node?.advertised ? node.name : ""
}

/** The next manoeuvre over the map: the HUD card of Wingull GPS (design 81), in its own tokens. */
function Hud({ net, trip, k, cumulative: cum, road, idPrefix, destination }: { net: Network; trip: Trip; k: number; cumulative: number[]; road: string; idPrefix: string; destination: string }) {
  const t = useTranslations("boletin.viaria.gps")
  const last = trip.steps.length - 1
  const current = trip.steps[k]
  const arrival = k === last
  const glyph = GLYPH[current.maneuver] ?? "straight"
  const text = current.maneuver === "roundabout" && current.roundaboutExit !== null ? t("maneuver.roundaboutExit", { exit: current.roundaboutExit }) : t(`maneuver.${current.maneuver}`)
  const place = current.placeName ? t("place", { place: current.placeName }) : t("noPlace")
  const segmentAt = trip.segmentIds[k]
  const length = net.segments.find((s) => s.id === segmentAt)?.length ?? 0
  return (
    <section className="gp-app absolute bottom-3 left-3 flex items-start gap-3 rounded-[16px] px-3 py-2.5" style={{ background: "rgb(var(--gp-paper))", color: "rgb(var(--gp-ink))", border: "1px solid var(--h)", width: 285, maxWidth: "calc(100% - 24px)", boxShadow: "0 4px 18px #0002" }} aria-labelledby={`${idPrefix}-hud-title`}>
      <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-gp-route text-white">
        <GpManeuverIcon kind={arrival ? "arrive" : glyph} className="h-7 w-7" />
      </span>
      <div className="min-w-0 flex-1">
        <h4 id={`${idPrefix}-hud-title`} className="mono truncate text-sm font-bold">
          {arrival ? t("arrival") : `${t("blocks", { count: length })}${road ? ` · ${road}` : ""}`}
        </h4>
        <p className="text-[1.05rem] font-extrabold leading-tight" aria-live="polite">{arrival ? destination : text}</p>
        <p className="text-xs">
          {arrival ? null : `${place} · ${t("remaining")} ${t("blocks", { count: Math.max(0, trip.distance - (cum[k] ?? 0)) })}`}
        </p>
      </div>
    </section>
  )
}

/** The requested limit of the road, as a sign. It is the limit asked for, not the speed of anyone. */
function LimitSign({ value, label }: { value: number; label: string }) {
  return (
    <div className="absolute right-3 top-3 flex flex-col items-center gap-1" role="img" aria-label={label}>
      <span className="grid h-[72px] w-[72px] place-items-center rounded-full bg-white font-bold" style={{ border: "8px solid #b43630", font: "700 26px var(--serif)" }}>
        {value}
      </span>
      <span className="mono text-center" style={{ fontSize: 11, background: "var(--p)", padding: "2px 6px", maxWidth: 120 }}>{label}</span>
    </div>
  )
}
