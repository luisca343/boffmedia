"use client"

import type { KeyboardEvent } from "react"

export type PinTone = "ok" | "bad" | "pend" | "live" | "neu"

const FILL: Record<PinTone, string> = { ok: "var(--ok)", bad: "var(--bad)", pend: "var(--pend)", live: "var(--live)", neu: "var(--m)" }

/**
 * A numbered marker on the plan. It opens its file on click or Enter. The number is the item's place in the
 * list, so the same marker reads the same in the map and in the index.
 */
export function AssetPin({
  x,
  y,
  n,
  tone,
  active,
  label,
  onSelect,
}: {
  x: number
  y: number
  n: string
  tone: PinTone
  active?: boolean
  label: string
  onSelect: () => void
}) {
  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      onSelect()
    }
  }
  return (
    <g role="button" tabIndex={0} aria-label={label} aria-pressed={active} transform={`translate(${x} ${y})`} onClick={onSelect} onKeyDown={onKeyDown} style={{ cursor: "pointer" }}>
      <title>{label}</title>
      <path d="M0 0L-9 -13A11 11 0 1 1 9 -13Z" style={{ fill: FILL[tone], stroke: active ? "var(--gold)" : "var(--p)", strokeWidth: active ? 3 : 1.5 }} />
      <text y="-9" textAnchor="middle" style={{ fill: "#fffdf7", font: "700 11px var(--mono)" }}>
        {n}
      </text>
    </g>
  )
}
