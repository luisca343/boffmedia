import * as React from "react"

/** Glyphs for Garaje. Outline strokes in currentColor; decorative unless a label is given. */
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const

export function GjNavIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden {...base} className={className}>
      <path d="M12 3 20 20.5 12 16.5 4 20.5Z" />
    </svg>
  )
}

export function GjFlagIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden {...base} className={className}>
      <path d="M5 21V4h11l-2 4 2 4H5" />
    </svg>
  )
}
