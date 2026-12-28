import * as React from "react"
import type { RoundaboutArms } from "@/services/mcef/roads/trip"

const TAU = Math.PI * 2
export const RING = 20
export const at = (angle: number, radius: number) => `${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`

/** The way round: in by the entry, anticlockwise seen from above (traffic keeps right) and out by the exit. */
export function wayRound(entry: number, exit: number): { line: string; head: string } {
  const sweep = (((entry - exit) % TAU) + TAU) % TAU || TAU
  const from = entry - 0.32
  let line = `M${at(entry, 54)}L${at(entry, 27)}Q${at(entry - 0.08, RING)} ${at(from, RING)}`
  for (let i = 1; i <= 12; i++) line += `L${at(from - ((sweep - 0.64) * i) / 12, RING)}`
  line += `Q${at(exit + 0.08, RING)} ${at(exit, 27)}L${at(exit, 42)}`
  const corner = (radius: number, side: number) =>
    `${(Math.cos(exit) * radius - Math.sin(exit) * side).toFixed(1)} ${(Math.sin(exit) * radius + Math.cos(exit) * side).toFixed(1)}`
  return { line, head: `M${corner(55, 0)}L${corner(41, 10)}L${corner(41, -10)}Z` }
}

/**
 * A roundabout as it is built, turned so that the driver comes in from below. Without its arms (a server that does
 * not tell them) it draws a plain one, in and straight on.
 */
export function Roundabout({ arms, className }: { arms?: RoundaboutArms; className?: string }) {
  const { entry, exit, others } = arms ?? { entry: Math.PI / 2, exit: -Math.PI / 2, others: [] }
  const turn = Math.PI / 2 - entry
  const way = wayRound(entry + turn, exit + turn)
  return (
    <svg aria-hidden viewBox="-60 -60 120 120" className={className ? `vl-roundabout ${className}` : "vl-roundabout"}>
      {others.map((angle) => (
        <path key={angle} d={`M${at(angle + turn, 22)}L${at(angle + turn, 50)}`} className="vl-arm" />
      ))}
      <circle r={RING} className="vl-arm" />
      <path d={way.line} className="vl-way" />
      <path d={way.head} className="vl-solid" />
    </svg>
  )
}
