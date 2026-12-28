import * as React from "react"

/** Glyphs of Garaje: outline strokes in currentColor, always beside their name. */
const PATHS = {
  gps: "M12 3 20 20.5 12 16.5 4 20.5Z",
  flag: "M6 21V4h11l-2.5 4L17 12H6",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  parking: "M5 4h14v16H5zM10 16V8h3.2a2.4 2.4 0 0 1 0 4.8H10",
  tow: "M3 17V8h5l3 4v5M11 15h10M3 17h18M5.5 17.8a1.8 1.8 0 1 0 3 0M15.5 17.8a1.8 1.8 0 1 0 3 0M14 15V9l6-3",
  key: "M14.5 9.5a4.5 4.5 0 1 0-3.3 4.3L13 15.5h2.5V18H18v2.5h3V17l-6.7-6.7M9 9h.01",
} as const

export type GjIconName = keyof typeof PATHS

export function GjIcon({ name, className }: { name: GjIconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className ?? "gj-icon"}>
      <path d={PATHS[name]} />
    </svg>
  )
}
