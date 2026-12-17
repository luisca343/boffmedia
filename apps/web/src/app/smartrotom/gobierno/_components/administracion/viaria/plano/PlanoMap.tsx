"use client"

import { useLayoutEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { AssetPin, type PinTone } from "../ui/AssetPin"
import { Button } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { pointAlong, polyline, zoomIn, zoomOut, FIT, type Viewport } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"
import { fitPlan, namePlace, NAME_SIZE, platePoint, type Insets as PlanInsets } from "@/app/smartrotom/gobierno/_utils/viaria/planFrame"
import { segmentStatus, type SegmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import { assetsOnSegment } from "@/app/smartrotom/gobierno/_utils/viaria/assets"
import { cutsFor } from "@/app/smartrotom/gobierno/_utils/viaria/causes"
import { PlanoTerrain } from "./PlanoTerrain"

export interface PlanoLayers {
  inventory: boolean
  incidents: boolean
  works: boolean
}

export type MarkKind = "asset" | "issue" | "work"

export interface PlanoMapProps {
  net: Network
  /** Prefix for SVG ids (patterns, the tree symbol). Two maps on one page must not share one. */
  idPrefix: string
  label: string
  selectedSegmentId: string | null
  selectedNodeId: string | null
  /** Segments of the current itinerary. Drawn as the current route, not as a closure. */
  route: readonly string[]
  /** Segments of the counterfactual itinerary, drawn dashed in green. */
  alternative: readonly string[]
  /** A road whose segments are highlighted, as in the catalogue. */
  roadHighlight?: string | null
  layers: PlanoLayers
  viewport: Viewport
  onViewport: (vp: Viewport) => void
  onSelectSegment: (id: string) => void
  onSelectNode: (id: string) => void
  onSelectMark?: (kind: MarkKind, id: string) => void
  /** The mark whose file is open: its pin is drawn with the gold ring of the 84. */
  activeMark?: { kind: MarkKind; id: string } | null
  /** Colour of the current route. The Vista GPS draws it in violet; the plan in blue. */
  routeColour?: string
  /** Draws the decorative ground of the prototype. Off = the grid alone. */
  terrain?: boolean
  /** Units kept clear at the foot of the frame (a card laid over the map). The network is fitted above it. */
  bottomReserve?: number
  /**
   * Screen pixels kept clear on each side, for what is laid over the map: the compass, the zoom buttons, the scale
   * tag. Pixels, not frame units, because those controls keep their size while the map box grows or shrinks.
   */
  clearPx?: Partial<PlanInsets>
  /** A driver's position on the plan: a violet disc with a triangle pointing along the road. Decorative. */
  driver?: { x: number; z: number; angle: number } | null
}

/**
 * The plan frame is 640 units high and as wide as the box it is drawn in, so the frame never crops (the in-game
 * window is 854 × 480, the desktop workspace far wider). Until the box is measured it assumes the workspace aspect.
 */
const H = 640
const W_DEFAULT = 990
const W_MIN = 480
const W_MAX = 1600
/** The compass sits top left and the scale tag bottom left; the zoom buttons bottom right. Kept symmetric. */
const CLEAR_PX: PlanInsets = { top: 16, right: 60, bottom: 16, left: 60 }

/** The colours of the 84 plan, by segment state. */
const STATE: Record<SegmentStatus, { stroke: string; dash?: string }> = {
  open: { stroke: "#716e5f" },
  closed: { stroke: "#a8322e", dash: "11 8" },
  cut: { stroke: "#9a4e27", dash: "3 7" },
  paused: { stroke: "#855608", dash: "10 4" },
  pending: { stroke: "#2b5599", dash: "1 5" },
}

/**
 * The schematic plan in the 84's grammar: a decorative ground, the roads with their casing and state, a plate with
 * each road's code, bullseye junctions with their names, numbered pins, and the closure and cut glyphs. The network
 * is projected uniformly into the frame, so the same data always reads the same. Every segment and junction is a
 * focusable control with a name, so the plan works from the keyboard and from a screen reader.
 */
export function PlanoMap({
  net,
  idPrefix,
  label,
  selectedSegmentId,
  selectedNodeId,
  route,
  alternative,
  roadHighlight,
  layers,
  viewport,
  onViewport,
  onSelectSegment,
  onSelectNode,
  onSelectMark,
  activeMark,
  routeColour = "#2b5599",
  terrain = true,
  bottomReserve = 0,
  clearPx,
  driver = null,
}: PlanoMapProps) {
  const t = useTranslations("boletin.viaria.plano")
  const ts = useTranslations("boletin.viaria.status")
  // A hidden junction keeps its place on the plan but never shows its name.
  const tn = (n: { advertised: boolean; name: string; code: string }) => (n.advertised ? n.name : n.code || t("hiddenNode"))
  const box = useRef<HTMLDivElement>(null)
  const [frame, setFrame] = useState({ W: W_DEFAULT, px: 0 })
  const W = frame.W
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => {
      const { width, height } = el.getBoundingClientRect()
      if (width > 0 && height > 0) setFrame({ W: Math.min(W_MAX, Math.max(W_MIN, Math.round((H * width) / height))), px: height })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // Frame units per screen pixel; before the box is measured, the workspace size (640 units ≈ 630 px).
  const unitsPerPx = frame.px > 0 ? H / frame.px : 1
  const clear = { ...CLEAR_PX, ...clearPx }
  const insets: PlanInsets = {
    top: clear.top * unitsPerPx,
    right: clear.right * unitsPerPx,
    bottom: clear.bottom * unitsPerPx + bottomReserve,
    left: clear.left * unitsPerPx,
  }
  const fit = fitPlan({ net, nameOf: tn, width: W, height: H, insets })
  const scale = fit.scale * viewport.zoom
  const cx = viewport.centre?.x ?? fit.centre.x
  const cz = viewport.centre?.z ?? fit.centre.z
  const world = `translate(${W / 2} ${H / 2}) scale(${scale}) translate(${-cx} ${-cz})`
  // Strokes, radii and type keep their size on the screen whatever the zoom: one screen unit is 1 / scale.
  const u = 1 / scale
  const routeSet = new Set(route)
  const altSet = new Set(alternative)
  const roadSet = (roadId: string | undefined) => roadHighlight != null && roadId === roadHighlight

  // Every mark is numbered by its place in the list the reader can open (the inventory, the reports, the works),
  // so the number on the plan is the number in the selector and in the file's kicker.
  const numbered = (index: number) => String(index + 1).padStart(2, "0")
  const marks: { key: string; kind: MarkKind; id: string; x: number; y: number; tone: PinTone; n: string; label: string; active: boolean }[] = []
  const isActive = (kind: MarkKind, id: string) => activeMark?.kind === kind && activeMark.id === id
  if (layers.inventory) {
    for (const a of net.assets) {
      if (a.state === "removed") continue
      const p = pointAlong(net.segments.find((s) => s.id === a.segmentId)?.samples ?? [], a.at)
      if (!p) continue
      const tone: PinTone = a.state === "operational" ? "ok" : "bad"
      marks.push({ key: `a-${a.id}`, kind: "asset", id: a.id, x: p.x, y: p.z, tone, n: numbered(net.assets.indexOf(a)), label: `${t("assetMark")} ${a.id}`, active: isActive("asset", a.id) })
    }
  }
  if (layers.incidents) {
    for (const i of net.issues) {
      if (i.state === "resolved") continue
      const asset = i.assetId ? net.assets.find((a) => a.id === i.assetId) : undefined
      const seg = net.segments.find((s) => s.id === (asset?.segmentId ?? i.segmentId))
      const p = asset ? pointAlong(seg?.samples ?? [], asset.at) : pointAlong(seg?.samples ?? [], 50)
      if (!p) continue
      marks.push({ key: `i-${i.id}`, kind: "issue", id: i.id, x: p.x, y: p.z, tone: "bad", n: numbered(net.issues.indexOf(i)), label: `${t("issueMark")} ${i.title}`, active: isActive("issue", i.id) })
    }
  }
  if (layers.works) {
    for (const w of net.works) {
      if (w.state === "finished" || w.state === "cancelled") continue
      const p = pointAlong(net.segments.find((s) => s.id === w.segmentId)?.samples ?? [], 50)
      if (!p) continue
      marks.push({ key: `w-${w.id}`, kind: "work", id: w.id, x: p.x, y: p.z, tone: "pend", n: numbered(net.works.indexOf(w)), label: `${t("workMark")} ${w.title}`, active: isActive("work", w.id) })
    }
  }

  // One plate per road: its code where the road runs farthest from any junction, so it never covers a name.
  const plates = net.roads.flatMap((r) => {
    const p = platePoint(net, r.id, scale)
    return p ? [{ id: r.id, code: r.code, x: p.x, z: p.z - 26 * u }] : []
  })

  // A closure or a physical cut gets its glyph at the middle of the segment.
  const glyphs = net.segments.flatMap((s) => {
    const status = segmentStatus(net, s.id)
    const cut = cutsFor(net, s.id, "ab").length > 0 || cutsFor(net, s.id, "ba").length > 0
    const kind = status === "closed" ? "closed" : cut || status === "cut" ? "cut" : null
    const p = kind ? pointAlong(s.samples, 50) : null
    return kind && p ? [{ id: s.id, kind, x: p.x, z: p.z }] : []
  })

  return (
    <div ref={box} className="absolute inset-0 flex flex-col">
      <svg role="group" aria-label={label} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="block h-full w-full flex-1" style={{ background: "var(--p)" }}>
        <defs>
          <pattern id={`${idPrefix}-grid`} width="55" height="55" patternUnits="userSpaceOnUse">
            <path d="M0 55V0H55" fill="none" stroke="#827c61" strokeWidth="1" opacity=".28" />
          </pattern>
        </defs>
        <rect width={W} height={H} style={{ fill: `url(#${idPrefix}-grid)` }} />

        <g transform={world}>
          {terrain && <PlanoTerrain net={net} idPrefix={idPrefix} bay={t("terrainBay")} river={t("terrainRiver")} />}

          {net.segments.map((s) => {
            const status = segmentStatus(net, s.id)
            const st = STATE[status]
            const onRoute = routeSet.has(s.id)
            const onAlt = altSet.has(s.id)
            const hl = roadSet(s.roadId)
            const selected = s.id === selectedSegmentId
            const pts = polyline(s)
            const from = net.nodes.find((n) => n.id === s.from)
            const to = net.nodes.find((n) => n.id === s.to)
            const names = `${from?.name ?? ""} – ${to?.name ?? ""}`
            const stateText = `${ts(status)}`
            const colour = onRoute ? routeColour : hl ? "#1d6b47" : st.stroke
            return (
              <g
                key={s.id}
                role="button"
                tabIndex={0}
                aria-label={`${t("segmentName", { names })} · ${s.length} · ${stateText}`}
                aria-pressed={selected}
                onClick={() => onSelectSegment(s.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    onSelectSegment(s.id)
                  }
                }}
                style={{ cursor: "pointer" }}
              >
                <polyline points={pts} style={{ fill: "none", stroke: "transparent", strokeWidth: 29 * u }} />
                {selected && <polyline points={pts} style={{ fill: "none", stroke: "#e9b64d", strokeWidth: 22 * u, strokeLinejoin: "round", opacity: 0.8 }} />}
                <polyline points={pts} style={{ fill: "none", stroke: "#fffdf7", strokeWidth: 12 * u, strokeLinejoin: "round" }} />
                <polyline
                  points={pts}
                  style={{
                    fill: "none",
                    stroke: colour,
                    strokeWidth: (onRoute || hl ? 7 : status === "open" ? 4 : 7) * u,
                    strokeDasharray: onRoute || hl || status === "open" ? undefined : st.dash,
                    strokeLinejoin: "round",
                  }}
                />
                {onAlt && <polyline points={pts} style={{ fill: "none", stroke: "#1d6b47", strokeWidth: 7 * u, strokeDasharray: "14 5", strokeLinejoin: "round" }} />}
                <title>{`${names} · ${s.length} · ${stateText}`}</title>
              </g>
            )
          })}

          {glyphs.map((g) => (
            <g key={`glyph-${g.id}`} transform={`translate(${g.x} ${g.z}) scale(${u})`} onClick={() => onSelectSegment(g.id)} style={{ cursor: "pointer" }}>
              <circle r="14" stroke="#fffdf7" strokeWidth="2" fill={g.kind === "closed" ? "#a8322e" : "#9a4e27"} />
              <text textAnchor="middle" y="7" fill="#fffdf7" fontSize="22" fontWeight="700">
                {g.kind === "closed" ? "−" : "!"}
              </text>
            </g>
          ))}

          {net.nodes.map((n) => {
            const selected = n.id === selectedNodeId
            const ink = selected ? "#975914" : n.advertised ? "#29291e" : "#716e5f"
            return (
              <g
                key={n.id}
                role="button"
                tabIndex={0}
                aria-label={n.advertised ? n.name : `${t("hiddenNode")} ${n.code}`}
                aria-pressed={selected}
                onClick={() => onSelectNode(n.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    onSelectNode(n.id)
                  }
                }}
                style={{ cursor: "pointer" }}
              >
                <circle cx={n.at.x} cy={n.at.z} r={11 * u} style={{ fill: "#fffdf7", stroke: "#fffdf7", strokeWidth: 9 * u }} />
                <circle cx={n.at.x} cy={n.at.z} r={10 * u} style={{ fill: "#fffdf7", stroke: ink, strokeWidth: 4 * u, strokeDasharray: n.advertised ? undefined : `${3 * u} ${3 * u}` }} />
                <circle cx={n.at.x} cy={n.at.z} r={4 * u} style={{ fill: ink }} />
                {n.roundabout && <circle cx={n.at.x} cy={n.at.z} r={17 * u} style={{ fill: "none", stroke: "#57523f", strokeWidth: 1.5 * u, strokeDasharray: `${4 * u} ${4 * u}` }} />}
                <text
                  {...(({ dx, dy, anchor }) => ({ x: n.at.x + dx * u, y: n.at.z + dy * u, textAnchor: anchor }))(namePlace(n, net))}
                  style={{ fill: "#282619", font: `${n.advertised ? 700 : 500} ${NAME_SIZE * u}px Newsreader, Georgia, serif`, paintOrder: "stroke", stroke: "#f8f5e9", strokeWidth: 7 * u }}
                >
                  {tn(n)}
                </text>
                <title>{n.advertised ? n.name : `${t("hiddenNode")} ${n.code}`}</title>
              </g>
            )
          })}

          {driver && (
            <g pointerEvents="none" transform={`translate(${driver.x} ${driver.z}) scale(${u * 1.2})`}>
              <circle r="15" fill="#6134cf" stroke="#fffdf7" strokeWidth="3" />
              <path d="M0 -7L6 6H-6Z" fill="#fffdf7" transform={`rotate(${driver.angle})`} />
            </g>
          )}

          {marks.map((m) => (
            <g key={m.key} transform={`translate(${m.x} ${m.y}) scale(${u * 1.4})`}>
              <AssetPin x={0} y={0} n={m.n} tone={m.tone} active={m.active} label={m.label} onSelect={() => onSelectMark?.(m.kind, m.id)} />
            </g>
          ))}

          {/* The plates come after the pins: a pin never covers the code of its road. */}
          {plates.map((p) => (
            <g key={`plate-${p.id}`} pointerEvents="none" transform={`translate(${p.x} ${p.z}) scale(${u})`}>
              <rect x="-25" y="-13" width="50" height="25" rx="3" fill="#26435c" stroke="#fffdf7" strokeWidth="2" />
              <text textAnchor="middle" y="5" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="14" fill="#fffdf7">
                {p.code}
              </text>
            </g>
          ))}

        </g>
      </svg>

      <svg aria-hidden="true" width="58" height="58" viewBox="-29 -29 58 58" className="absolute left-3 top-3">
        <circle r="26" fill="#fffdf7e6" stroke="#a49e88" />
        <path d="M0 -15L-8 15 0 10 8 15Z" fill="#1a1814" />
        <text y="-18" textAnchor="middle" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10" fill="#1a1814">
          N
        </text>
      </svg>

      <div className="absolute bottom-3 right-3 flex flex-col" style={{ border: "1px solid var(--h)", background: "var(--p)" }}>
        <Button size="sm" tone="qui" aria-label={t("zoomIn")} disabled={viewport.zoom >= 4} onClick={() => onViewport(zoomIn(viewport))}>
          +
        </Button>
        <Button size="sm" tone="qui" aria-label={t("zoomOut")} disabled={viewport.zoom <= 1} onClick={() => onViewport(zoomOut(viewport))}>
          −
        </Button>
        <Button size="sm" tone="qui" aria-label={t("centre")} onClick={() => onViewport(FIT)}>
          ◎
        </Button>
      </div>
      <span className="absolute bottom-3 left-3 px-3 py-2" style={{ background: "#fffdf7e0", font: "500 13px var(--mono)", letterSpacing: ".08em" }}>
        {t("schematic")}
      </span>
    </div>
  )
}
