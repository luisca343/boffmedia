import * as React from "react"
import { at, RING, wayRound } from "./Roundabout"

/** One arm of a roundabout on the plan: its map bearing in radians and what its number says. */
export type PlanArm = { id: string; angle: number; text: string; state: "entry" | "exit" | "shut" | "open" }

/**
 * A roundabout seen from above with north up and its arms numbered, as whoever looks after the road needs it. The way
 * drawn goes from the entry to the exit chosen. A shut arm is still there and still counts.
 */
export function RoundaboutPlan({ arms, chosen, label }: { arms: readonly PlanArm[]; /** The arm whose way is drawn. */ chosen: string | null; label: string }) {
  const entry = arms.find((a) => a.state === "entry")
  const exit = arms.find((a) => a.id === chosen && a !== entry)
  const way = entry && exit ? wayRound(entry.angle, exit.angle) : null
  return (
    <svg role="img" aria-label={label} viewBox="-60 -60 120 120" className="vl-roundabout">
      {arms.map((a) => (
        <path key={a.id} d={`M${at(a.angle, 22)}L${at(a.angle, 50)}`} className="vl-arm" data-state={a.state} />
      ))}
      <circle r={RING} className="vl-arm" />
      {way ? <path d={way.line} className="vl-way" /> : null}
      {arms.map((a) => (
        <g key={a.id} transform={`translate(${at(a.angle, 50)})`} className="vl-arm-number" data-state={a.state === "shut" ? "shut" : a === exit ? "exit" : undefined}>
          <circle r={8.5} />
          <text y={3.6} textAnchor="middle">
            {a.text}
          </text>
        </g>
      ))}
    </svg>
  )
}
