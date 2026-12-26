import * as React from "react"
import { RoadShield } from "./RoadShield"

export type SignArrow = "straight" | "left" | "right" | "exit"
export type SignLine = { arrow: SignArrow; place: string; far?: string }

const TURN: Record<SignArrow, number> = { straight: 0, left: -90, right: 90, exit: 45 }

/** The arrow of a road sign, in the text's colour. */
export function SignArrowIcon({ arrow }: { arrow: SignArrow }) {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="vl-sign-arrow" style={{ transform: `rotate(${TURN[arrow]}deg)` }}>
      <path d="M24 44V17" />
      <path d="M24 4L36 20H12Z" className="vl-solid" />
    </svg>
  )
}

/**
 * A direction sign as it hangs over the road: the plate of its road and a line per destination. `brown` is the post
 * that points to a place to visit. Its size follows the font size of whatever holds it.
 */
export function RoadSign({ road, lines, tone = "blue", label }: { road?: string; lines: readonly SignLine[]; tone?: "blue" | "brown"; label?: string }) {
  return (
    <div className="vl-sign" data-tone={tone} role={label ? "img" : undefined} aria-label={label}>
      {road ? (
        <div className="vl-sign-road">
          <RoadShield code={road} />
        </div>
      ) : null}
      {lines.map((line, i) => (
        <div key={i} className="vl-sign-line">
          <SignArrowIcon arrow={line.arrow} />
          <span>{line.place || "—"}</span>
          {line.far ? <small>{line.far}</small> : null}
        </div>
      ))}
    </div>
  )
}
