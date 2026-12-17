"use client"

import type { ArmView } from "@/app/smartrotom/gobierno/_utils/viaria/roundabout"

export interface RoundaboutDiagramProps {
  /** Arms in circulation order from the entry, as `arrangeArms` returns them. */
  arms: readonly ArmView[]
  selectedSegmentId: string | null
  onSelect: (segmentId: string) => void
  /** Title and line of each arm's box. Hidden names are the caller's to hide. */
  labelFor: (arm: ArmView) => { title: string; sub: string }
  centre: string
  /** A second, smaller line under the centre: the number of arms, as the 84 writes it. */
  centreSub?: string
  label: string
  idPrefix: string
}

const W = 960
const H = 528
const CX = W / 2
const CY = H / 2
const ISLAND = 115

/**
 * The diagram of one roundabout. Each arm sits where its road really leaves the junction (its bearing from the
 * drawn geometry), not in the order of the list. The entry arm is blue; an exit is green when open, red when
 * closed or cut. Every arm is a focusable control, so the diagram works without the mouse.
 */
export function RoundaboutDiagram({ arms, selectedSegmentId, onSelect, labelFor, centre, centreSub, label, idPrefix }: RoundaboutDiagramProps) {
  return (
    <svg role="group" aria-label={label} viewBox={`0 0 ${W} ${H}`} className="block h-full w-full" preserveAspectRatio="xMidYMid meet" style={{ background: "var(--g)" }}>
      <defs>
        <pattern id={`${idPrefix}-ring-grid`} width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M32 0H0V32" style={{ fill: "none", stroke: "var(--h2)" }} />
        </pattern>
      </defs>
      <rect width={W} height={H} style={{ fill: `url(#${idPrefix}-ring-grid)` }} />

      {arms.map((arm) => {
        const dx = Math.cos(arm.bearing)
        const dy = Math.sin(arm.bearing)
        const colour = arm.entry ? "var(--live)" : arm.status === "closed" || arm.status === "cut" ? "var(--bad)" : arm.status === "paused" ? "var(--pend)" : "var(--ok)"
        const bx = clamp(CX + dx * 300, 120, W - 120)
        const by = clamp(CY + dy * 200, 52, H - 52)
        return (
          <line key={`road-${arm.segmentId}`} x1={CX + dx * (ISLAND - 5)} y1={CY + dy * (ISLAND - 5)} x2={bx - dx * 105} y2={by - dy * 36} style={{ stroke: colour, strokeWidth: 56 }} strokeLinecap="butt" />
        )
      })}
      {arms.map((arm) => {
        const dx = Math.cos(arm.bearing)
        const dy = Math.sin(arm.bearing)
        const bx = clamp(CX + dx * 300, 120, W - 120)
        const by = clamp(CY + dy * 200, 52, H - 52)
        return (
          <line key={`dash-${arm.segmentId}`} x1={CX + dx * ISLAND} y1={CY + dy * ISLAND} x2={bx - dx * 105} y2={by - dy * 36} style={{ stroke: "var(--p)", strokeWidth: 2, strokeDasharray: "10 9" }} />
        )
      })}

      <circle cx={CX} cy={CY} r={ISLAND} style={{ fill: "var(--h2)", stroke: "var(--m)", strokeWidth: 60 }} />
      <circle cx={CX} cy={CY} r={ISLAND} style={{ fill: "none", stroke: "var(--p)", strokeWidth: 2, strokeDasharray: "12 10" }} />
      {/* Circulation: four chevrons on the carriageway, turning clockwise as the traffic does. */}
      {[0, 90, 180, 270].map((deg) => {
        const rad = (deg * Math.PI) / 180
        return <path key={`chev-${deg}`} transform={`translate(${CX + ISLAND * Math.sin(rad)} ${CY - ISLAND * Math.cos(rad)}) rotate(${deg})`} d="M-10 -10L9 0L-10 10Z" style={{ fill: "var(--p)" }} />
      })}
      <text x={CX} y={centreSub ? CY - 6 : CY - 4} textAnchor="middle" style={{ fill: "var(--i)", font: "600 26px var(--serif)" }}>
        {centre}
      </text>
      {centreSub && (
        <text x={CX} y={CY + 20} textAnchor="middle" style={{ fill: "var(--i)", font: "500 15px var(--mono)" }}>
          {centreSub}
        </text>
      )}

      {arms.map((arm) => {
        const dx = Math.cos(arm.bearing)
        const dy = Math.sin(arm.bearing)
        const bx = clamp(CX + dx * 300, 120, W - 120)
        const by = clamp(CY + dy * 200, 52, H - 52)
        const { title, sub } = labelFor(arm)
        const selected = arm.segmentId === selectedSegmentId
        const colour = arm.entry ? "var(--live)" : arm.status === "closed" || arm.status === "cut" ? "var(--bad)" : "var(--ok)"
        return (
          <g
            key={arm.segmentId}
            role="button"
            tabIndex={0}
            aria-label={`${title} · ${sub}`}
            aria-pressed={selected}
            onClick={() => onSelect(arm.segmentId)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onSelect(arm.segmentId)
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <rect x={bx - 105} y={by - 36} width={210} height={72} style={{ fill: "var(--p)", stroke: selected ? "var(--gold)" : colour, strokeWidth: selected ? 4 : 2 }} />
            <text x={bx} y={by - 4} textAnchor="middle" style={{ fill: colour, font: "600 21px var(--serif)" }}>
              {title}
            </text>
            <text x={bx} y={by + 19} textAnchor="middle" style={{ fill: "var(--i)", font: "500 14px var(--mono)" }}>
              {sub}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v))
}
