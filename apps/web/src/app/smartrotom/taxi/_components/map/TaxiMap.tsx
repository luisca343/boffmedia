"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react"
import { useTranslations } from "next-intl"
import type { Region } from "@boffmedia/shared"
import { cn } from "@/lib/utils"
import type { EnrichedStop, Position, TaxiConfig } from "../../_types"
import type { StopEvent } from "../../_utils/events"
import { reachRadius, ringFare } from "../../_utils/fare"
import { distance, placeName } from "../../_utils/geo"
import {
  WHEEL_STEP,
  ZOOM_STEP,
  circlePath,
  frame,
  gridCell,
  SCALE_ROW_PX,
  pan,
  placeMap,
  project,
  reachLabel,
  regionLabel,
  ringLabel,
  ringRadii,
  scaleBar,
  zoomAt,
  zoomBy,
  type Offset,
  type Size,
  type View,
} from "../../_utils/mapView"
import type { TripPhase } from "../../_hooks/useTrip"
import { Icon } from "../Icon"

export type MapStatus = "loading" | "error" | "empty" | "ok"
export interface MapLayers {
  rings: boolean
  reach: boolean
  /** The zone of every live hunt, with a chip, and a flag on the stop beside it. */
  events: boolean
  /** A tick on the pins of the stops the player has been to. */
  visited: boolean
}

interface TaxiMapProps {
  status: MapStatus
  stops: EnrichedStop[]
  regions: Region[]
  /** Where the viewer stands. Null: not read, so there is no «you», no rings and no route. */
  origin: Position | null
  /** Consulta: the code of the stop the fares are measured from. The marker reads «<CODE> · ORIGEN», not «TÚ». */
  originCode?: string | null
  cfg: TaxiConfig | null
  balance: number | null
  selected: EnrichedStop | null
  phase: TripPhase
  layers: MapLayers
  onLayers: (next: MapLayers) => void
  onPick: (id: string) => void
  /** Stop ids the player has travelled to: the «Paradas visitadas» layer ticks them. */
  visited: ReadonlySet<string>
  /** Live hunts; each draws its zone and picks its nearest stop. */
  events: StopEvent[]
  formatMoney: (n: number) => string
  formatNumber: (n: number) => string
}

const px = (n: number) => `calc(50% + ${n.toFixed(1)}px)`
const stopDrag = (e: PointerEvent) => e.stopPropagation()

/**
 * The map. It keeps its own maths (`_utils/mapView.ts`) and none of the shared SmartRotom
 * map: this one is drawn at true scale, with fare rings around the player and an edge arrow
 * for every stop that is off screen.
 *
 * The layout never asks the viewport how big it is — the app lays out by container queries —
 * but a map has to know its OWN size to project anything, so it measures itself with a
 * ResizeObserver. `k` undoes the CSS scale the app applies on very large screens, so a drag
 * of N screen pixels still moves the world by N map pixels.
 */
export function TaxiMap(props: TaxiMapProps) {
  const { status, stops, regions, origin, cfg, balance, selected, phase, layers } = props
  const t = useTranslations("taxi.map")
  const ref = useRef<HTMLElement>(null)
  const kRef = useRef(1)
  const dragRef = useRef<{ x: number; y: number; v: View } | null>(null)
  const [size, setSize] = useState<Size>({ w: 740, h: 750 })
  const [view, setView] = useState<View | null>(null)
  const [fly, setFly] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [layersOpen, setLayersOpen] = useState(false)

  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    const rect = el.getBoundingClientRect()
    kRef.current = w > 0 && rect.width > 0 ? rect.width / w : 1
    if (w > 40 && h > 40) setSize((s) => (Math.abs(w - s.w) > 1 || Math.abs(h - s.h) > 1 ? { w, h } : s))
  }, [])

  useEffect(() => {
    measure()
    const el = ref.current
    if (!el || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])

  // Picking a stop, or a trip changing phase, hands the camera back to the automatic framing.
  const selectedId = selected?.id ?? null
  useEffect(() => {
    setView(null)
    setFly(true)
  }, [selectedId, phase])

  const auto = useMemo<View>(() => {
    if (selected && origin && distance(origin.x, origin.z, selected.x, selected.z) > 8 && phase !== "receipt") {
      return frame([origin, selected], size, 300, 230)
    }
    const pts = origin ? [...stops, origin] : stops
    return pts.length ? frame(pts, size, 200, 120) : { cx: 0, cz: 0, s: 0.1 }
  }, [selected, origin, stops, size, phase])
  const v = view ?? auto

  const travelling = phase === "travelling"
  const ready = status === "ok"

  // ── landmass ────────────────────────────────────────────────────────────
  const land = useMemo(
    () =>
      regions
        .filter((r) => r.points && r.points.length >= 3)
        .map((r) => `M${r.points.map((p) => `${p.x} ${p.z}`).join("L")}Z`)
        .join(""),
    [regions],
  )
  const regionNames = useMemo(() => {
    const withStops = new Set(stops.map((s) => s.region).filter(Boolean))
    const seen = new Set<string>()
    const out: { name: string; points: { x: number; z: number }[] }[] = []
    for (const r of regions) {
      const name = placeName(r.name)
      if (withStops.has(name) && !seen.has(name) && (r.points?.length ?? 0) >= 3) {
        seen.add(name)
        out.push({ name, points: r.points })
      }
    }
    return out
  }, [regions, stops])

  // ── pins ────────────────────────────────────────────────────────────────
  const playerOffset = origin ? project(origin, v) : { ox: 0, oy: 0 }
  const placedMap = useMemo(
    () => placeMap(stops, v, size, origin ? project(origin, v) : { ox: 9999, oy: 9999 }, selectedId),
    [stops, v, size, origin, selectedId],
  )
  const placed = placedMap.pins
  // Labels that sit on a plate or an edge arrow move on: every pin counts, on screen or pinned to the edge.
  const taken: Offset[] = placed
  const byId = new Map(stops.map((s) => [s.id, s] as const))

  // ── rings, reach, route ───────────────────────────────────────────────────
  const showRings = ready && layers.rings && Boolean(origin) && Boolean(cfg) && !travelling
  let ringsPath = ""
  const ringLabels: { at: Offset; text: string }[] = []
  if (showRings && origin && cfg) {
    for (const r of ringRadii(v.s, size)) {
      ringsPath += circlePath(origin.x, origin.z, r)
      const at = ringLabel(origin, r, v, size, taken)
      if (at) ringLabels.push({ at, text: props.formatMoney(ringFare(r, cfg)) })
    }
  }
  const reachR = ready && layers.reach && origin && cfg && balance != null && !travelling ? reachRadius(balance, cfg) : null
  const reachPath = reachR != null && origin ? circlePath(origin.x, origin.z, reachR) : ""
  const reachAt = reachR != null && origin ? reachLabel(origin, reachR, v, size, taken) : null
  const route =
    selected && origin && !selected.here && (phase === "idle" || travelling) ? `M${origin.x} ${origin.z}L${selected.x} ${selected.z}` : ""

  // ── hunts: the zone circle and a chip under it that picks the stop ─────────────
  let eventsPath = ""
  const eventChips: { id: number; title: string; stopId: string; at: Offset; mini: boolean }[] = []
  if (ready && layers.events) {
    for (const e of props.events) {
      if (!byId.has(e.stopId)) continue
      const r = e.radius ?? 0
      if (r > 0) eventsPath += circlePath(e.x, e.z, r)
      const below = project({ x: e.x, z: e.z + r }, v)
      const at = { ox: below.ox, oy: below.oy + (v.s >= 0.075 ? 15 : 4) }
      if (Math.abs(at.ox) <= size.w / 2 - 60 && Math.abs(at.oy) <= size.h / 2 - 14) {
        eventChips.push({ id: e.id, title: e.title, stopId: e.stopId, at, mini: v.s < 0.075 })
      }
    }
  }

  const regLabels = ready && v.s >= 0.075 ? regionNames.map((r) => ({ name: r.name, at: regionLabel(r.points, v, size, taken, r.name) })).filter((r) => r.at) : []
  const grid = gridCell(v, size)
  const bar = scaleBar(v.s)
  const hw = size.w / 2 - 30
  const hh = size.h / 2 - 22
  const me = { ox: Math.max(-hw, Math.min(hw, playerOffset.ox)), oy: Math.max(-hh, Math.min(hh, playerOffset.oy)) }

  const message = status === "loading" ? t("loading") : status === "error" ? t("error") : status === "empty" ? t("empty") : null

  // ── gestures ────────────────────────────────────────────────────────────
  const onDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    dragRef.current = { x: e.clientX, y: e.clientY, v }
    setFly(false)
    setDragging(true)
    setView(v)
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* a synthetic pointer: dragging still works inside the element */
    }
  }
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const d = dragRef.current
    if (d) setView(pan(d.v, e.clientX - d.x, e.clientY - d.y, kRef.current))
  }
  const onUp = () => {
    dragRef.current = null
    setDragging(false)
  }
  const onWheel = (e: WheelEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const k = kRef.current
    const pointer = { ox: (e.clientX - r.left - r.width / 2) / k, oy: (e.clientY - r.top - r.height / 2) / k }
    setFly(false)
    setView(zoomAt(v, e.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, pointer))
  }
  const fitAll = () => {
    setFly(true)
    setView(frame(origin ? [...stops, origin] : stops, size, 200, 120))
  }

  const layerList: { id: keyof MapLayers; label: string }[] = [
    { id: "rings", label: t("layers.rings") },
    { id: "reach", label: t("layers.reach") },
    { id: "events", label: t("layers.events") },
    { id: "visited", label: t("layers.visited") },
  ]

  return (
    <section
      ref={ref}
      className={cn("tx-map", fly && "tx-fly", dragging && "tx-drag", travelling && "tx-viajando")}
      data-tx-map
      aria-label={t("label")}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onWheel={onWheel}
    >
      <p className="sr-only">{t("note")}</p>
      <div className="tx-map-grid" style={{ backgroundSize: `${grid.cell.toFixed(2)}px ${grid.cell.toFixed(2)}px`, backgroundPosition: `${grid.x.toFixed(1)}px ${grid.y.toFixed(1)}px` }} />
      <svg className="tx-map-svg" width="2" height="2" aria-hidden="true">
        <g className="tx-map-g" style={{ transform: `translate(${(-v.cx * v.s).toFixed(2)}px, ${(-v.cz * v.s).toFixed(2)}px) scale(${v.s.toFixed(5)})` }}>
          <path className="tx-m-land" d={ready ? land || "M0 0" : "M0 0"} />
          <path className="tx-m-rings" d={ringsPath || "M0 0"} />
          <path className="tx-m-reach" d={reachPath || "M0 0"} />
          <path className="tx-m-evz" d={eventsPath || "M0 0"} />
          <path className="tx-m-route-c" d={route || "M0 0"} />
          <path className="tx-m-route" d={route || "M0 0"} />
        </g>
      </svg>

      {regLabels.map((r) => (
        <span key={r.name} className="tx-m-reg" aria-hidden="true" style={{ left: px(r.at!.ox), top: px(r.at!.oy) }}>
          {r.name}
        </span>
      ))}
      {ringLabels.map((r, i) => (
        <span key={i} className="tx-m-ringl" aria-hidden="true" style={{ left: px(r.at.ox), top: px(r.at.oy) }}>
          {r.text}
        </span>
      ))}
      {eventChips.map((c) => (
        <button
          key={c.id}
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className={cn("tx-m-ev", c.mini && "tx-mini")}
          title={c.title}
          style={{ left: px(c.at.ox), top: px(c.at.oy) }}
          onClick={() => props.onPick(c.stopId)}
          onPointerDown={stopDrag}
        >
          <Icon name="flag" size={12} />
          <span>{c.title}</span>
        </button>
      ))}
      {reachAt ? (
        <span className="tx-m-reachl" aria-hidden="true" style={{ left: px(reachAt.ox), top: px(reachAt.oy) }}>
          {v.s >= 0.075 ? t("reachFull") : t("reachShort")}
        </span>
      ) : null}

      {ready
        ? placed.map((p) => {
            const s = byId.get(p.id)
            if (!s) return null
            const on = selectedId === s.id
            return (
              <button
                key={s.id}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                className={cn(
                  "tx-pin",
                  p.side === "left" && "tx-izq",
                  on && "tx-on tx-show",
                  p.off && "tx-fuera",
                  s.unaffordable && "tx-cara",
                  v.s >= 0.15 && "tx-show",
                )}
                style={{ left: px(p.ox), top: px(p.oy) }}
                onClick={() => props.onPick(s.id)}
                onPointerDown={stopDrag}
                aria-pressed={on}
                aria-label={s.here ? t("pinHere", { name: s.name }) : t("pinPrice", { name: s.name, price: s.price != null ? props.formatMoney(s.price) : "—" })}
              >
                {p.off ? (
                  <span className="tx-pin-arrow" style={{ transform: `rotate(${p.deg}deg)` }}>
                    <Icon name="nav" size={12} />
                  </span>
                ) : null}
                <span className="tx-pin-code">{s.code}</span>
                {p.side ? <span className="tx-pin-name">{s.name}</span> : null}
                {layers.events && !p.off && s.event ? (
                  <span className="tx-pin-ev">
                    <Icon name="flag" size={10} />
                  </span>
                ) : null}
                {layers.visited && !p.off && props.visited.has(s.id) ? (
                  <span className="tx-pin-tick">
                    <Icon name="check" size={10} />
                  </span>
                ) : null}
              </button>
            )
          })
        : null}

      {origin && (status === "ok" || status === "empty") ? (
        <span className={cn("tx-yo", props.originCode && "tx-origen")} style={{ left: px(me.ox), top: px(me.oy) }} aria-hidden="true">
          <i />
          <b>{props.originCode ? t("origin", { code: props.originCode }) : t("you")}</b>
        </span>
      ) : null}

      <div className="tx-map-ctl" onPointerDown={stopDrag}>
        <button type="button" className="tx-mbtn" onClick={() => { setFly(true); setView(zoomBy(v, ZOOM_STEP)) }} aria-label={t("zoomIn")} title={t("zoomIn")}>
          <Icon name="plus" size={17} />
        </button>
        <button type="button" className="tx-mbtn" onClick={() => { setFly(true); setView(zoomBy(v, 1 / ZOOM_STEP)) }} aria-label={t("zoomOut")} title={t("zoomOut")}>
          <Icon name="minus" size={17} />
        </button>
        {origin ? (
          <button
            type="button"
            className="tx-mbtn"
            onClick={() => {
              setFly(true)
              setView({ cx: origin.x, cz: origin.z, s: Math.max(v.s, 0.11) })
            }}
            aria-label={props.originCode ? t("recenterOrigin") : t("recenter")}
            title={props.originCode ? t("recenterOrigin") : t("recenter")}
          >
            <Icon name="locate" size={17} />
          </button>
        ) : null}
        <button type="button" className="tx-mbtn" onClick={fitAll} aria-label={t("fitAll")} title={t("fitAll")}>
          <Icon name="fit" size={17} />
        </button>
        <button type="button" className={cn("tx-mbtn", layersOpen && "tx-on")} onClick={() => setLayersOpen((o) => !o)} aria-expanded={layersOpen} aria-label={t("layersLabel")} title={t("layersLabel")}>
          <Icon name="layers" size={17} />
        </button>
      </div>

      {layersOpen ? (
        <div className="tx-capas" onPointerDown={stopDrag} role="group" aria-label={t("layersLabel")}>
          {layerList.map((l) => (
            <button key={l.id} type="button" className={cn("tx-capa", layers[l.id] && "tx-on")} aria-pressed={layers[l.id]} onClick={() => props.onLayers({ ...layers, [l.id]: !layers[l.id] })}>
              <i className="tx-sw" />
              {l.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="tx-map-scale" style={{ bottom: 12 + placedMap.scaleRow * SCALE_ROW_PX }} aria-hidden="true">
        <i style={{ width: `${bar.px}px` }} />
        <span>{t("scale", { blocks: props.formatNumber(bar.blocks) })}</span>
      </div>
      <div className="tx-map-n" aria-hidden="true">
        {t("north")}
      </div>
      {message ? (
        <div className="tx-map-msg" role="status">
          {message}
        </div>
      ) : null}
    </section>
  )
}
