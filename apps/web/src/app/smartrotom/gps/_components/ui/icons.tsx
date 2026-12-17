import * as React from "react"

/** Glyphs for GPS. Outline strokes in currentColor; decorative (the names sit beside them). */
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const

export function GpNavIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden {...base} className={className}>
      <path d="M12 3 20 20.5 12 16.5 4 20.5Z" />
    </svg>
  )
}

export function GpPinIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden {...base} className={className}>
      <path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  )
}

export function GpCarIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden {...base} className={className}>
      <path d="M5 16v-4.5l2-4.5h10l2 4.5V16" />
      <path d="M3.5 16h17" />
      <circle cx="7.5" cy="16.5" r="1.6" />
      <circle cx="16.5" cy="16.5" r="1.6" />
    </svg>
  )
}

export function GpSearchIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden {...base} className={className}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </svg>
  )
}

export function GpChevronIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden {...base} className={className}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

export function GpCloseIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden {...base} className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

/** The guide's manoeuvre glyph. `arrive` reuses the pin; a roundabout is a ring with its exit arrow. */
export function GpManeuverIcon({
  kind,
  className,
}: {
  kind: "straight" | "left" | "right" | "turnAround" | "roundabout" | "arrive"
  className?: string
}) {
  if (kind === "arrive") return <GpPinIcon className={className} />
  if (kind === "roundabout") {
    return (
      <svg aria-hidden {...base} className={className}>
        <circle cx="12" cy="12" r="3.5" />
        <path d="M12 3.5v5M10 5.5l2-2 2 2" />
      </svg>
    )
  }
  return (
    <svg aria-hidden {...base} className={className}>
      <path d={MANEUVER_PATH[kind]} />
    </svg>
  )
}

const MANEUVER_PATH = {
  straight: "M12 19V5M6 11l6-6 6 6",
  left: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v5",
  right: "M15 14l5-5-5-5M20 9H10a6 6 0 0 0-6 6v5",
  turnAround: "M8 19v-8a4 4 0 0 1 8 0v9M13 16l3 3 3-3",
} as const
