"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { fitFrame, keepInside, Ledger, lengthOf, linePath, pointAt, scaleBar, toScreen, type Frame, type Insets, type Size } from "./frame"
import { isTerasWorld, type PlaceKind, type Plan, type PlanPoint, type RoadKind } from "./plan"
import { TERRAIN, type MapSkin } from "./terrain"

export type PinTone = "mine" | "free" | "neutral" | "good" | "bad" | "work"
export type MapPin = { id: string; at: PlanPoint; text: string; tone: PinTone; active?: boolean; label: string }
/** A road that cannot be taken, or not in full, and why: the line changes and a sign stands on it. */
export type MapMark = { road: number; tone: "cut" | "closed" | "work" }
export type MapLabels = { map: string; player: string; zoomIn: string; zoomOut: string; centre: string }

const WIDTH: Record<RoadKind | "none", number> = { W: 7, N: 5.2, R: 3.2, S: 2.2, none: 5.2 }
/** Names by weight: the size of the letter, and how close the map has to be before they appear. */
const NAME: Record<PlaceKind | "goal", { width: number; height: number; from: number }> = {
  goal: { width: 10.4, height: 20, from: 0 },
  town: { width: 8.4, height: 16, from: 0 },
  hamlet: { width: 7.3, height: 14, from: 0.06 },
  spot: { width: 7.3, height: 14, from: 0.075 },
}
const BY_WEIGHT: readonly PlaceKind[] = ["town", "hamlet", "spot"]
const ORDER: readonly (RoadKind | "none")[] = ["S", "R", "none", "N", "W"]

const read = <T,>(value: T | ((size: Size) => T), size: Size): T => (typeof value === "function" ? (value as (size: Size) => T)(size) : value)

function useSize(initial: Size): [React.RefObject<HTMLDivElement | null>, Size] {
  const ref = React.useRef<HTMLDivElement>(null)
  const [size, setSize] = React.useState(initial)
  React.useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = box
      if (width && height) setSize((old) => (old.width === width && old.height === height ? old : { width, height }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])
  return [ref, size]
}

/**
 * The road map every road app shares. It draws the public network, the names that fit and the pins it is handed, over
 * the relief of the Teras world when the network is that world's. The app chooses the skin, what to frame and what to
 * pin; the map never fetches and never decides what is private.
 *
 * It fits `focus` inside the box minus `insets` (whatever is laid over the map); both may depend on the size of the
 * box, because an app lays other things over a small one. The reader can drag, zoom and come
 * back to that frame; a new `focus` keeps the reader's zoom until they centre again.
 */
export function RoadMap({
  plan,
  skin,
  focus,
  insets,
  maxScale = 0.6,
  pins = [],
  player,
  heading,
  route,
  goal,
  alternative,
  marks,
  selectedRoad,
  selectedNode,
  highlight,
  onRoad,
  onNode,
  onPin,
  labels,
  controls = true,
  formatDistance,
  className,
}: {
  plan: Plan | null
  skin: MapSkin
  focus: readonly PlanPoint[] | ((size: Size) => readonly PlanPoint[])
  insets?: Insets | ((size: Size) => Insets)
  maxScale?: number
  pins?: readonly MapPin[]
  player?: PlanPoint | null
  /** Which way the player goes, in degrees on the map. With it the dot becomes an arrow. */
  heading?: number
  /** The way to follow, drawn over the roads. */
  route?: readonly PlanPoint[]
  /** Where the way ends. Its name is written first and larger. */
  goal?: { at: PlanPoint; name: string } | null
  /** Another way to compare with, drawn dashed over the first. */
  alternative?: readonly PlanPoint[]
  /** Replaces the plain «shut» line of the roads it names. */
  marks?: readonly MapMark[]
  selectedRoad?: number | null
  selectedNode?: number | null
  /** The code of a road to set apart from the rest. */
  highlight?: string | null
  /** With these the map is also a way to choose. Whoever uses it offers another one that needs no pointer. */
  onRoad?: (index: number) => void
  onNode?: (index: number) => void
  onPin?: (id: string) => void
  labels: MapLabels
  controls?: boolean
  /** Writes the scale bar's length, e.g. «200 m». */
  formatDistance?: (blocks: number, whole?: boolean) => string
  className?: string
}) {
  const [box, size] = useSize({ width: 640, height: 420 })
  const [view, setView] = React.useState({ zoom: 1, dx: 0, dz: 0 })
  const drag = React.useRef<{ x: number; y: number; dx: number; dz: number } | null>(null)

  const terrain = React.useMemo(() => isTerasWorld(plan), [plan])
  // The first picture is the whole world. The opening frame stays on it; the reader may still drag past its edge.
  const framed = fitFrame(read(focus, size), size, read(insets, size), maxScale)
  const fitted = terrain ? keepInside(framed, size, TERRAIN[skin][0]) : framed
  const frame: Frame = { x: fitted.x + view.dx, z: fitted.z + view.dz, scale: fitted.scale * view.zoom }
  const at = (p: PlanPoint) => toScreen(p, frame, size)
  const onScreen = (p: { x: number; y: number }, margin = 0) => p.x > -margin && p.y > -margin && p.x < size.width + margin && p.y < size.height + margin

  const growth = Math.max(0.55, Math.min(1.9, Math.pow(frame.scale / 0.09, 0.42)))
  const roads = [...(plan?.roads ?? [])].sort((a, b) => ORDER.indexOf(a.kind ?? "none") - ORDER.indexOf(b.kind ?? "none"))
  const lines = roads.map((road) => ({ road, d: linePath(road.points, frame, size), width: WIDTH[road.kind ?? "none"] * growth }))

  // Pins and the player come first, then names, then shields: each asks for free space and is left out without it.
  const ledger = new Ledger(size)
  if (player) {
    const p = at(player)
    ledger.block({ x: p.x - 15, y: p.y - 15, width: 30, height: 30 })
  }
  for (const pin of pins) {
    const p = at(pin.at)
    ledger.block({ x: p.x - 16, y: p.y - 38, width: 32, height: 38 })
  }
  if (goal) {
    const p = at(goal.at)
    ledger.block({ x: p.x - 14, y: p.y - 38, width: 28, height: 42 })
  }
  if (controls) {
    ledger.block({ x: size.width - 180, y: size.height - 46, width: 180, height: 46 })
    ledger.block({ x: size.width - 66, y: size.height - 160, width: 66, height: 160 })
  }
  // Several nodes may carry one town's name: all of them count as that place, but the map writes it once.
  const written = new Set<string>()
  const places = [...(plan?.places ?? [])].sort((a, b) => BY_WEIGHT.indexOf(a.kind) - BY_WEIGHT.indexOf(b.kind))
  const names = [...(goal ? [{ ...goal.at, name: goal.name, kind: "goal" as const }] : []), ...places].flatMap((place) => {
    const p = at(place)
    const letter = NAME[place.kind]
    if (written.has(place.name) || frame.scale < letter.from || !onScreen(p)) return []
    const width = place.name.length * letter.width
    const { height } = letter
    const spots =
      place.kind === "goal"
        ? [
            { x: p.x + 17, y: p.y - 34 },
            { x: p.x - 17 - width, y: p.y - 34 },
          ]
        : [
            { x: p.x + 10, y: p.y - height / 2 },
            { x: p.x - 10 - width, y: p.y - height / 2 },
            { x: p.x - width / 2, y: p.y + 9 },
            { x: p.x - width / 2, y: p.y - 9 - height },
          ]
    const spot = spots.find((s) => ledger.claim({ ...s, width, height }))
    if (!spot) return []
    written.add(place.name)
    return [{ name: place.name, kind: place.kind, x: spot.x, y: spot.y + height * 0.8 }]
  })
  const shields: { key: string; code: string; kind: RoadKind; x: number; y: number; width: number }[] = []
  if (frame.scale > 0.045) {
    const seen = new Map<string, number>()
    for (const road of [...roads].reverse()) {
      if (!road.code || !road.kind || (seen.get(road.code) ?? 0) >= 2 || lengthOf(road.points) * frame.scale < 54) continue
      const width = road.code.length * 8.2 + 9
      for (const share of [0.5, 0.35, 0.65]) {
        const point = pointAt(road.points, share)
        const p = point ? at(point) : null
        if (!p || !onScreen(p, -22) || !ledger.claim({ x: p.x - width / 2, y: p.y - 10, width, height: 20 })) continue
        seen.set(road.code, (seen.get(road.code) ?? 0) + 1)
        shields.push({ key: `${road.index}`, code: road.code, kind: road.kind, x: p.x, y: p.y, width })
        break
      }
    }
  }

  const marked = new Map((marks ?? []).map((m) => [m.road, m.tone]))
  const signs = lines.flatMap(({ road }) => {
    const tone = marked.get(road.index)
    const point = tone ? pointAt(road.points, 0.2) : null
    const p = point ? at(point) : null
    return tone && p && onScreen(p) ? [{ index: road.index, tone, ...p }] : []
  })
  const touching = (index: number) => (plan?.roads ?? []).filter((r) => [r.points[0], r.points[r.points.length - 1]].some((p) => p && plan?.nodes[index] && p.x === plan.nodes[index].x && p.z === plan.nodes[index].z)).length
  const chosen = selectedNode == null ? null : plan?.nodes[selectedNode]
  const picked = selectedRoad == null ? undefined : lines.find((l) => l.road.index === selectedRoad)

  const zoomBy = (factor: number) => setView((v) => ({ ...v, zoom: Math.max(0.4, Math.min(12, v.zoom * factor)) }))
  const bar = scaleBar(frame.scale)
  const you = player ? at(player) : null
  const end = goal ? at(goal.at) : null
  const way = route && route.length > 1 ? linePath(route, frame, size) : null

  return (
    <div
      ref={box}
      className={cn("vl-map", className)}
      data-skin={skin}
      data-fixed={controls ? undefined : true}
      onPointerDown={(e) => {
        if (!controls || (e.target as Element).closest("button,[data-pick]")) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY, dx: view.dx, dz: view.dz }
      }}
      onPointerMove={(e) => {
        const from = drag.current
        if (from) setView((v) => ({ ...v, dx: from.dx - (e.clientX - from.x) / frame.scale, dz: from.dz - (e.clientY - from.y) / frame.scale }))
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      {terrain
        ? TERRAIN[skin]
            .filter((picture) => frame.scale > picture.fromScale)
            .map((picture) => {
              const corner = at({ x: picture.minX, z: picture.minZ })
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={picture.image.src}
                  src={picture.image.src}
                  alt=""
                  draggable={false}
                  className="vl-terrain"
                  style={{ left: corner.x, top: corner.y, width: (picture.maxX - picture.minX) * frame.scale, height: (picture.maxZ - picture.minZ) * frame.scale }}
                />
              )
            })
        : null}
      <svg width={size.width} height={size.height} role="img" aria-label={labels.map}>
        {lines.map(({ road, d, width }) => (
          <path key={`c${road.index}`} d={d} className="vl-casing" data-kind={road.kind ?? undefined} strokeWidth={width + (road.kind === "S" ? 0 : 3)} />
        ))}
        {lines.map(({ road, d, width }) => (
          <path key={`r${road.index}`} d={d} className="vl-road" data-kind={road.kind ?? undefined} strokeWidth={width} />
        ))}
        {highlight ? lines.map(({ road, d, width }) => (road.code === highlight ? <path key={`h${road.index}`} d={d} className="vl-glow" strokeWidth={width + 7} /> : null)) : null}
        {picked ? <path d={picked.d} className="vl-picked" strokeWidth={picked.width + 8} /> : null}
        {way ? (
          <>
            <path d={way} className="vl-way-edge" />
            <path d={way} className="vl-way-line" />
          </>
        ) : null}
        {alternative && alternative.length > 1 ? <path d={linePath(alternative, frame, size)} className="vl-way-other" /> : null}
        {lines.map(({ road, d }) => (marked.has(road.index) ? <path key={`m${road.index}`} d={d} className="vl-shut" data-tone={marked.get(road.index)} /> : road.shut ? <path key={`x${road.index}`} d={d} className="vl-shut" /> : null))}
        {onRoad
          ? lines.map(({ road, d }) => <path key={`t${road.index}`} d={d} data-pick className="vl-touch" onClick={() => onRoad(road.index)} />)
          : null}
        {frame.scale > 0.05
          ? (plan?.roundabouts ?? []).map((p) => {
              const s = at(p)
              return onScreen(s) ? <circle key={`${p.x},${p.z}`} cx={s.x} cy={s.y} r={3.4 * growth} className="vl-node" /> : null
            })
          : null}
        {onNode && frame.scale > 0.05
          ? (plan?.nodes ?? []).map((n) => {
              const s = at(n)
              if (!onScreen(s) || (!n.roundabout && touching(n.index) < 3)) return null
              return <circle key={`j${n.index}`} data-pick cx={s.x} cy={s.y} r={n.roundabout ? 9 : 7} className="vl-touch-node" onClick={() => onNode(n.index)} />
            })
          : null}
        {chosen ? <circle cx={at(chosen).x} cy={at(chosen).y} r={7} className="vl-node" data-picked /> : null}
        {shields.map((s) => (
          <g key={s.key} transform={`translate(${s.x} ${s.y})`} className="vl-plate" data-kind={s.kind}>
            <rect x={-s.width / 2} y={-9.5} width={s.width} height={19} rx={3.5} />
            <text y={4.6} textAnchor="middle">
              {s.code}
            </text>
          </g>
        ))}
        {names.map((n) => (
          <text key={n.name} x={n.x} y={n.y} className="vl-place" data-kind={n.kind}>
            {n.name}
          </text>
        ))}
        {signs.map((s) => (
          <g key={s.index} transform={`translate(${s.x} ${s.y})`} className="vl-mark" data-tone={s.tone}>
            <circle r={11} />
            <path d={s.tone === "closed" ? "M-5.5 0H5.5" : s.tone === "cut" ? "M0 -5.5V1M0 5V5.2" : "M-5 5H5M-3 5L0 -5.5L3 5M-1.9 1H1.9"} />
          </g>
        ))}
        {pins.map((pin) => {
          const p = at(pin.at)
          const pick = onPin
            ? {
                "data-pick": true,
                role: "button",
                tabIndex: 0,
                "aria-label": pin.label,
                onClick: () => onPin(pin.id),
                onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key !== "Enter" && e.key !== " ") return
                  e.preventDefault()
                  onPin(pin.id)
                },
              }
            : {}
          return (
            <g key={pin.id} {...pick} transform={`translate(${p.x} ${p.y})${pin.active ? " scale(1.25)" : ""}`} className="vl-pin" data-tone={pin.tone} data-active={pin.active || undefined}>
              <title>{pin.label}</title>
              <path d="M0 0L-9 -13.5A12.5 12.5 0 1 1 9 -13.5Z" />
              <text y={-17.6} textAnchor="middle">
                {pin.text}
              </text>
            </g>
          )
        })}
        {end ? (
          <g transform={`translate(${end.x} ${end.y})`} className="vl-goal">
            <ellipse rx={7} ry={3} />
            <path d="M0 0L-10 -17A14 14 0 1 1 10 -17Z" />
            <circle cy={-24} r={5} />
          </g>
        ) : null}
        {you ? (
          <g transform={`translate(${you.x} ${you.y})`} className="vl-player">
            <title>{labels.player}</title>
            <circle r={heading === undefined ? 22 : 24} className="vl-player-halo" />
            <circle r={heading === undefined ? 10 : 14.5} />
            {heading === undefined ? null : <path d="M8.5 0L-5.5 -6.8L-2.6 0L-5.5 6.8Z" transform={`rotate(${heading})`} />}
          </g>
        ) : null}
      </svg>
      {controls ? (
        <>
          <div className="vl-map-controls">
            <button type="button" aria-label={labels.zoomIn} onClick={() => zoomBy(1.5)}>
              <svg aria-hidden viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
            </button>
            <button type="button" aria-label={labels.zoomOut} onClick={() => zoomBy(1 / 1.5)}>
              <svg aria-hidden viewBox="0 0 24 24"><path d="M5 12h14" /></svg>
            </button>
            <button type="button" aria-label={labels.centre} onClick={() => setView({ zoom: 1, dx: 0, dz: 0 })}>
              <svg aria-hidden viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" /><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" /></svg>
            </button>
          </div>
          {formatDistance ? (
            <div aria-hidden className="vl-scale">
              <span>{formatDistance(bar.blocks, true)}</span>
              <i style={{ width: bar.width }} />
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
