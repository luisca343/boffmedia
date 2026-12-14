"use client"

import { useId, useMemo, type KeyboardEvent } from "react"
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

  if (plotEntries.length === 0) {
    return <Empty title={t("noPlotsTitle")} body={t("noPlotsBody")} />
  }

  const PAD = 20
  const mono = { fontFamily: "var(--mono)" }

  // Plots are SVG groups: give each the button role, a name, tab stop and Enter/Space.
  const pinProps = (label: string, activate: () => void) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": label,
    onClick: activate,
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        activate()
      }
    },
  })

  return (
    <div className="scroll relative h-full overflow-auto" style={{ background: "#E9E5D6" }}>
      <svg
        viewBox={`0 0 ${proj.width} ${proj.height}`}
        style={{ width: "128%", minWidth: 760 }}
        className="mx-auto block"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern id={hatchId} width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#B9B29C" strokeWidth="1.2" opacity="0.7" />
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
                y={y0 - 6}
                className="text-[0.6875rem] font-medium uppercase"
                style={mono}
                fill={color}
                stroke="#E9E5D6"
                strokeWidth={3}
                paintOrder="stroke"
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
              {...pinProps(t("plotLabel", { number: p.number, status: tk(key) }), () => onSelectPlot(p))}
              aria-pressed={isSel}
            >
              <path
                d={polygonPath(pts, proj)}
                fill={free ? `url(#${hatchId})` : PLOT_FILL[key]}
                stroke={isSel ? "#1D6B47" : "#1A1814"}
                strokeWidth={isSel ? 3.5 : 1.3}
                strokeDasharray={free && !isSel ? "4 3" : undefined}
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
              <text x={proj.x(c.x)} y={proj.y(c.z) + 4} textAnchor="middle" className="text-[0.6875rem] font-bold" style={mono} fill="#1A1814" pointerEvents="none">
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
            className="text-[1.0625rem] font-semibold"
            style={{ fontFamily: "var(--serif)" }}
            fill="#1A1814"
            pointerEvents="none"
          >
            {townName(town)}
          </text>
        ))}
      </svg>
    </div>
  )
}
