import * as React from "react"

/** Glyphs of GPS: outline strokes in currentColor, always beside their name or on a labelled button. */
const PATHS = {
  search: "M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM16 16l5 5",
  close: "M6 6l12 12M18 6L6 18",
  back: "M15 5l-7 7 7 7",
  vehicle: "M4 16v-4l2-5h12l2 5v4M3 16h18M7 16v2M17 16v2M7 12.5h10",
  town: "M4 20V11l5-4 5 4v9M14 20V6l6 3v11M2.5 20h19M8 20v-4h2v4",
  spot: "M2.5 19 9 8l4 6.5 2.5-3.5 6 8ZM18 5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z",
  start: "M12 3 20 20.5 12 16.5 4 20.5Z",
  day: "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M12 2v2.5M12 19.5V22M2 12h2.500M19.5 12H22M5 5l1.8 1.800M17.2 17.200L19 19M19 5l-1.8 1.800M6.8 17.200L5 19",
  night: "M20 14.500A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500Z",
} as const

export type GpIconName = keyof typeof PATHS

export function GpIcon({ name, solid }: { name: GpIconName; solid?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="gp-icon" data-solid={solid || undefined}>
      <path d={PATHS[name]} />
    </svg>
  )
}
