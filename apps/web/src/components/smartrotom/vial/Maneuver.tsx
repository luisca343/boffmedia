import * as React from "react"
import type { RoundaboutArms, StepKind } from "@/services/mcef/roads/trip"
import { Roundabout } from "./Roundabout"

export type ManeuverKind = StepKind | "walk"

/** The line and the solid part of each sign, on a 48 px board. */
const SIGN: Record<Exclude<ManeuverKind, "roundabout">, readonly [line: string, solid: string]> = {
  straight: ["M24 43V16", "M24 4L35 19H13Z"],
  depart: ["M24 43V16", "M24 4L35 19H13Z"],
  left: ["M35 43V25a7 7 0 0 0-7-7H17", "M4 18L19 7V29Z"],
  right: ["M13 43V25a7 7 0 0 1 7-7H31", "M44 18L29 7V29Z"],
  turnAround: ["M34 43V18a9.5 9.5 0 0 0-19 0V28", "M15 42L4 27H26Z"],
  arrive: ["", "M24 45S9 30.5 9 19a15 15 0 1 1 30 0C39 30.5 24 45 24 45ZM24 25a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z"],
  walk: ["M22 17l-7 7v7M22 17l6 5 7 2M22 17l-1 12 7 5 1 10M21 29l-3 7-6 7", "M25 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z"],
}

/** The arrow of a manoeuvre, in the text's colour. It only draws: the words beside it say the same. */
export function Maneuver({ kind, arms, className }: { kind: ManeuverKind; arms?: RoundaboutArms; className?: string }) {
  if (kind === "roundabout") return <Roundabout arms={arms} className={className} />
  const [line, solid] = SIGN[kind]
  return (
    <svg aria-hidden viewBox="0 0 48 48" className={className ? `vl-turn ${className}` : "vl-turn"}>
      {line ? <path d={line} /> : null}
      <path d={solid} className="vl-solid" />
    </svg>
  )
}
