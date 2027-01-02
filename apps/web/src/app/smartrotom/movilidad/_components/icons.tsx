import * as React from "react"

/** Glyphs of Movilidad: outline strokes in currentColor, always beside their name or on a labelled button. */
const PATHS = {
  go: "M12 3 20 20.5 12 16.5 4 20.5Z",
  vehicle: "M4 16v-4l2-5h12l2 5v4M3 16h18M7 16v2M17 16v2M7 12.5h10",
  tag: "M4 12V4h8l8 8-8 8zM8 8h.01",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  parking: "M5 4h14v16H5zM10 16V8h3.2a2.4 2.4 0 0 1 0 4.8H10",
  tow: "M3 17V8h5l3 4v5M11 15h10M3 17h18M5.5 17.8a1.8 1.8 0 1 0 3 0M15.5 17.8a1.8 1.8 0 1 0 3 0M14 15V9l6-3",
  key: "M14.5 9.5a4.5 4.5 0 1 0-3.3 4.3L13 15.5h2.5V18H18v2.5h3V17l-6.7-6.7M9 9h.01",
  pin: "M12 21s-7-6.5-7-11.5a7 7 0 1 1 14 0C19 14.5 12 21 12 21ZM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4.5l3 2",
  warn: "M12 4 21 19.5H3ZM12 10v4M12 17v.1",
  ok: "M5 12.5l4.5 4.5L19 7.5",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  flag: "M6 21V4h11l-2.5 4L17 12H6",
  return: "M4 9h11a5 5 0 0 1 0 10H8M8 5 4 9l4 4",
  bag: "M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2",
  person: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5a7.5 7.5 0 0 1 15 0",
  day: "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19",
  parcel: "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9",
  close: "M6 6l12 12M18 6 6 18",
  up: "M5 15l7-7 7 7",
  night: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z",
} as const

export type MbIconName = keyof typeof PATHS

export function MbIcon({ name, solid }: { name: MbIconName; solid?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="mb-icon" data-solid={solid || undefined}>
      <path d={PATHS[name]} />
    </svg>
  )
}

/** A state in words behind its own coloured glyph. The colour only repeats what both already say. */
export function MbState({ icon, tone, children }: { icon: MbIconName; tone: "ok" | "care" | "stop" | "info" | "calm"; children: React.ReactNode }) {
  return (
    <span className="mb-state" data-tone={tone}>
      <MbIcon name={icon} />
      <span>{children}</span>
    </span>
  )
}
