import * as React from "react"
import type { Insets, MapLink, MapNode, MapPoint, Viewport } from "../_types/map"
import { fitTransform, pathToPoints, pathPoints, safeArea, toScreen } from "../_utils/projection"
import { labelBox, placeLabels } from "../_utils/labels"

function sameSpot(a: MapPoint, b?: MapPoint): boolean {
  return b !== undefined && a.x === b.x && a.z === b.z
}

/**
 * Schematic plan of the road network (design 81). Every link is drawn from its own `path` with one
 * scale on both axes. Roads are white between tan casings, closed links grey and dashed, cut links
 * coral and dotted, and the route violet with a darker outline. Nothing here invents terrain: the
 * background is a flat schematic colour, and only the network is drawn.
 */
export function MapCanvas({
  viewport,
  insets,
  links,
  nodes = [],
  route,
  origin,
  destination,
  label,
  labels,
  destinationLabel,
}: {
  viewport: Viewport
  insets: Insets
  links: readonly MapLink[]
  nodes?: readonly MapNode[]
  /** Flattened X/Z path of the route, origin first. */
  route?: readonly number[]
  origin?: MapPoint
  destination?: MapPoint
  /** Accessible name of the whole plan. */
  label: string
  labels: { origin: string; destination: string; cut: string; closed: string }
  /** The name of the chosen destination; it labels the pin. Falls back to the generic label. */
  destinationLabel?: string
}) {
  const allPoints: MapPoint[] = [
    ...links.flatMap((l) => pathPoints(l.path)),
    ...(route ? pathPoints(route) : []),
    ...(origin ? [origin] : []),
    ...(destination ? [destination] : []),
  ]
  // Fit to the area the overlays leave free, so the origin, the route and the destination are
  // never hidden behind the panel or the summary.
  const safe = safeArea(viewport, insets)
  const t = fitTransform(allPoints, safe)
  const o = origin ? toScreen(origin, t) : null
  const d = destination ? toScreen(destination, t) : null
  const routePoints = route && route.length >= 4 ? pathToPoints(route, t) : null

  // The pin: a teardrop whose tip is the destination point, with a paper dot in the head.
  const pinHead = d ? { x: d.x, y: d.y - 22 } : null
  // Names never print over each other, the player's label or the pin (two overlapping names read as neither).
  const reserved = [
    ...(o ? [labelBox(labels.origin, o.x + 20, o.y + 6), { x: o.x - 21, y: o.y - 21, width: 42, height: 42 }] : []),
    ...(d ? [labelBox(destinationLabel ?? labels.destination, d.x + 18, d.y - 30), { x: d.x - 14, y: d.y - 38, width: 28, height: 38 }] : []),
  ]
  const shown = nodes.filter((node) => !sameSpot(node, origin) && !sameSpot(node, destination))
  const screen = shown.map((node) => ({ ...toScreen(node, t), label: node.label }))
  const placed = placeLabels(screen, reserved)
  return (
    <svg
      viewBox={`0 0 ${viewport.width} ${viewport.height}`}
      role="img"
      aria-label={label}
      className="block h-full w-full bg-[#F3EEDA]"
      preserveAspectRatio="xMidYMid meet"
    >
      {links.map((link, i) => {
        const points = pathToPoints(link.path, t)
        if (!points) return null
        if (link.broken) {
          return <polyline key={`b${i}`} points={points} fill="none" stroke="#D63A37" strokeWidth={5} strokeDasharray="2 8" strokeLinecap="round" />
        }
        if (link.closed) {
          return (
            <polyline
              key={`l${i}`}
              points={points}
              fill="none"
              stroke="#9aa3ad"
              strokeWidth={5}
              strokeDasharray="10 8"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.85}
            />
          )
        }
        // A road is white between tan casings, as on printed plans.
        return (
          <g key={`l${i}`} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points={points} stroke="#CDBF9F" strokeWidth={15} />
            <polyline points={points} stroke="#FFFFFF" strokeWidth={10} />
          </g>
        )
      })}
      {screen.map((p, i) => {
        // A node that is the origin or the destination is already marked by the pin or the dot, so it
        // is not in `shown`; drawing its name too would print two labels in one place.
        const spot = placed[i]
        return (
          <g key={`n${i}`}>
            <circle cx={p.x} cy={p.y} r={6} fill="#FFFEF7" stroke="#18374A" strokeWidth={3} />
            {spot ? (
              <text x={spot.x} y={spot.y} textAnchor={spot.anchor} fontSize={17} fontWeight={700} fill="#18374A" stroke="#FFFEF7" strokeWidth={5} paintOrder="stroke">
                {p.label}
              </text>
            ) : null}
          </g>
        )
      })}
      {routePoints ? (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline points={routePoints} stroke="#3E1E8C" strokeWidth={16} />
          <polyline points={routePoints} stroke="#6134CF" strokeWidth={10} />
        </g>
      ) : null}
      {o ? (
        <g>
          <circle cx={o.x} cy={o.y} r={21} fill="#2F6BEA" fillOpacity={0.2} />
          <circle cx={o.x} cy={o.y} r={13} fill="#2F6BEA" stroke="#FFFFFF" strokeWidth={3.5} />
          <path d={`M${o.x - 4} ${o.y - 5} L${o.x + 6} ${o.y} L${o.x - 4} ${o.y + 5} Z`} fill="#FFFFFF" />
          <text x={o.x + 20} y={o.y + 6} fontSize={17} fontWeight={700} fill="#18374A" stroke="#FFFEF7" strokeWidth={5} paintOrder="stroke">
            {labels.origin}
          </text>
        </g>
      ) : null}
      {d && pinHead ? (
        <g>
          <path d={`M${d.x} ${d.y} L${d.x - 11} ${pinHead.y + 8} A 13 13 0 1 1 ${d.x + 11} ${pinHead.y + 8} Z`} fill="#6134CF" stroke="#FFFEF7" strokeWidth={3} strokeLinejoin="round" />
          <circle cx={pinHead.x} cy={pinHead.y} r={4.5} fill="#FFFEF7" />
          <text x={d.x + 18} y={d.y - 30} fontSize={17} fontWeight={700} fill="#18374A" stroke="#FFFEF7" strokeWidth={5} paintOrder="stroke">
            {destinationLabel ?? labels.destination}
          </text>
        </g>
      ) : null}
    </svg>
  )
}
