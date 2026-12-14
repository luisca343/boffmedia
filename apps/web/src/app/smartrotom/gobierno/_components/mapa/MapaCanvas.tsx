"use client"

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import type { Region } from "@boffmedia/shared"
import { Empty } from "../boletin"
import { PLOT_FILL, plotKey, zonaInk } from "../../_utils/catastro"
import { townName } from "../../_utils/format"
import { bounds, centroid, fitProjection, indexRegions, polygonPath, townColor, type Pt } from "../../_utils/geo"
import type { Parcela, Zona } from "../../_types"

/**
 * The plan of the region: every plot drawn from its real WorldGuard polygon, a town's own boundary
 * as a tinted landmass when the world registers one, and a dashed outline around each zone. Shared by
 * the Sede Mapa and the Catastro Mapa tab. Zones are outlines only (their rule and edit live in the
 * Catastro's Zonas tab), so the only thing a reader can press is a plot.
 *
 * Text is sized in screen pixels (divided by the SVG's rendered scale), so it stays at 11.5 px or more
 * however narrow the pane is. The plots are one tab stop: the arrow keys walk to the nearest plot in
 * that direction, Enter or Space picks it.
 */
export function MapaCanvas({
  parcelas,
  regions,
  zonas,
  selectedPlotId,
  onSelectPlot,
}: {
  parcelas: Parcela[]
  regions: Region[]
  zonas: Zona[]
  selectedPlotId: string | null
  onSelectPlot: (p: Parcela) => void
}) {
  const t = useTranslations("boletin.mapa")
  const tk = useTranslations("boletin.catastro.status")
  const hatchId = `gb-hatch-${useId().replace(/:/g, "")}`

  const regionsByName = useMemo(() => indexRegions(regions), [regions])

  // The SVG is drawn 128% of the pane wide (never under 760 px): measure the pane to know its scale.
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null)
  const [paneW, setPaneW] = useState(0)
  useEffect(() => {
    if (!wrap) return
    const read = () => setPaneW(wrap.clientWidth)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [wrap])

  const plotEls = useRef(new Map<string, SVGGElement>())
  const [focusId, setFocusId] = useState<string | null>(null)

  // Only plots whose WorldGuard region we can actually resolve are drawn — a plot with a
  // stale or renamed regionId is skipped rather than placed at a guessed position.
  const plotEntries = useMemo(
    () =>
      parcelas
        .map((p) => ({ p, region: regionsByName.get(p.regionId) }))
        .filter((e): e is { p: Parcela; region: Region } => !!e.region),
    [parcelas, regionsByName],
  )

  const proj = useMemo(() => {
    const allPoints = plotEntries.flatMap((e) => e.region.points as Pt[])
    return fitProjection(allPoints, { width: 1000, pad: 140 })
  }, [plotEntries])

  const towns = useMemo(() => Array.from(new Set(parcelas.map((p) => p.town))), [parcelas])

  // A town's own boundary, when the world registers one. Not every town necessarily has one;
  // those simply render with no backdrop, just their plots.
  const townCentroids = useMemo(() => {
    const map = new Map<string, Pt>()
    for (const town of towns) {
      const region = regionsByName.get(town)
      if (region) {
        map.set(town, centroid(region.points as Pt[]))
        continue
      }
      const members = plotEntries.filter((e) => e.p.town === town)
      if (members.length) map.set(town, centroid(members.map((e) => centroid(e.region.points as Pt[]))))
    }
    return map
  }, [towns, regionsByName, plotEntries])

  const zonaBoxes = useMemo(
    () =>
      zonas
        .map((z) => {
          const members = plotEntries.filter((e) => e.p.zonaId === z.id)
          if (!members.length) return null
          const pts = members.flatMap((e) => e.region.points as Pt[])
          const b = bounds(pts)
          return { zona: z, ...b }
        })
        .filter((v): v is { zona: Zona; minX: number; maxX: number; minZ: number; maxZ: number } => !!v),
    [zonas, plotEntries],
  )

  // Where each plot sits on screen, for the arrow-key walk.
  const spots = useMemo(() => plotEntries.map(({ p, region }) => ({ id: p.regionId, ...centroidOf(region.points as Pt[], proj) })), [plotEntries, proj])
  const tabStop = [focusId, selectedPlotId].find((id) => id && spots.some((q) => q.id === id)) ?? spots[0]?.id ?? null

  const walk = useCallback(
    (from: string, key: string) => {
      const here = spots.find((q) => q.id === from)
      if (!here) return
      const dir = key === "ArrowRight" ? [1, 0] : key === "ArrowLeft" ? [-1, 0] : key === "ArrowDown" ? [0, 1] : [0, -1]
      let best: { id: string; score: number } | null = null
      for (const q of spots) {
        if (q.id === from) continue
        const along = (q.x - here.x) * dir[0] + (q.y - here.y) * dir[1]
        if (along <= 0) continue
        const across = Math.abs((q.x - here.x) * dir[1]) + Math.abs((q.y - here.y) * dir[0])
        const score = along + 2 * across
        if (!best || score < best.score) best = { id: q.id, score }
      }
      if (best) {
        setFocusId(best.id)
        plotEls.current.get(best.id)?.focus()
      }
    },
    [spots],
  )

  if (plotEntries.length === 0) {
    return <Empty title={t("noPlotsTitle")} body={t("noPlotsBody")} />
  }

  const PAD = 20
  const mono = { fontFamily: "var(--mono)" }
  // One screen pixel in the SVG's own units: text and halos are sized with it, so they do not shrink with the pane.
  const px = proj.width / Math.max(760, paneW * 1.28)

  // Plots are SVG groups: give each the button role, a name, tab stop and Enter/Space.
  const pinProps = (id: string, label: string, activate: () => void) => ({
    role: "button" as const,
    tabIndex: id === tabStop ? 0 : -1,
    "aria-label": label,
    onClick: activate,
    onFocus: () => setFocusId(id),
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        activate()
      } else if (e.key.startsWith("Arrow")) {
        e.preventDefault()
        walk(id, e.key)
      }
    },
  })

  return (
    <div ref={setWrap} className="scroll relative h-full overflow-auto" style={{ background: "var(--hv)" }}>
      <svg
        viewBox={`0 0 ${proj.width} ${proj.height}`}
        style={{ width: "128%", minWidth: 760 }}
        className="mx-auto block"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern id={hatchId} width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--h)" strokeWidth="1.2" />
          </pattern>
        </defs>

        {/* town landmass, where the world registers a boundary region for it */}
        {towns.map((town) => {
          const region = regionsByName.get(town)
          if (!region) return null
          const hue = townColor(town)
          return (
            <path
              key={town}
              d={polygonPath(region.points as Pt[], proj)}
              fill={hue}
              fillOpacity={0.1}
              stroke={hue}
              strokeOpacity={0.4}
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          )
        })}

        {/* urbanismo zonas — a dashed footprint around their member plots */}
        {zonaBoxes.map(({ zona, minX, maxX, minZ, maxZ }) => {
          const color = zonaInk(zona.kind)
          const x0 = proj.x(minX - PAD)
          const y0 = proj.y(minZ - PAD)
          const w = proj.x(maxX + PAD) - x0
          const h = proj.y(maxZ + PAD) - y0
          return (
            <g key={zona.id} pointerEvents="none">
              <rect x={x0} y={y0} width={w} height={h} rx={2} fill={color} fillOpacity={0.06} stroke={color} strokeOpacity={0.6} strokeWidth={1.4} strokeDasharray="6 4" />
              <text
                x={x0 + 2}
                y={y0 - 6 * px}
                className="font-medium uppercase"
                style={{ ...mono, fontSize: 11.5 * px, fill: color, stroke: "var(--hv)", strokeWidth: 3 * px, paintOrder: "stroke" }}
              >
                {zona.name}
              </text>
            </g>
          )
        })}

        {/* plots — real WorldGuard polygons, not placeholder squares */}
        {plotEntries.map(({ p, region }) => {
          const pts = region.points as Pt[]
          const c = centroid(pts)
          const key = plotKey(p)
          const free = key === "vacante" || (key === "sin_registrar" && !p.owner)
          const isSel = selectedPlotId === p.regionId
          return (
            <g
              key={p.regionId}
              className="cursor-pointer"
              ref={(el) => {
                if (el) plotEls.current.set(p.regionId, el)
                else plotEls.current.delete(p.regionId)
              }}
              data-plot-id={p.regionId}
              {...pinProps(p.regionId, t("plotLabel", { number: p.number, status: tk(key) }), () => onSelectPlot(p))}
              aria-pressed={isSel}
            >
              <path
                d={polygonPath(pts, proj)}
                fill={free ? `url(#${hatchId})` : PLOT_FILL[key]}
                stroke={isSel ? "var(--ok)" : "var(--i)"}
                strokeWidth={isSel ? 3.5 : 1.3}
                strokeDasharray={free && !isSel ? "4 3" : undefined}
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
              <text x={proj.x(c.x)} y={proj.y(c.z) + 4 * px} textAnchor="middle" className="font-bold" style={{ ...mono, fontSize: 12 * px, fill: "var(--i)" }} pointerEvents="none">
                {p.number}
              </text>
            </g>
          )
        })}

        {/* town labels */}
        {Array.from(townCentroids.entries()).map(([town, c]) => (
          <text
            key={town}
            x={proj.x(c.x)}
            y={proj.y(c.z) - 58}
            textAnchor="middle"
            className="font-semibold"
            style={{ fontFamily: "var(--serif)", fontSize: 17 * px, fill: "var(--i)" }}
            pointerEvents="none"
          >
            {townName(town)}
          </text>
        ))}
      </svg>
    </div>
  )
}

function centroidOf(points: Pt[], proj: { x: (n: number) => number; y: (n: number) => number }) {
  const c = centroid(points)
  return { x: proj.x(c.x), y: proj.y(c.z) }
}
