import type { ReactElement } from "react"

/** The canvas's glyph set, drawn inline on a 24 grid. Decorative: the control carries the label. */
const GLYPHS = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  cesta: (
    <>
      <path d="M5 8h14l-1 12H6z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12 5 5 9-10" />,
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />,
  tienda: (
    <>
      <path d="M3 12V4h8l10 10-8 8z" />
      <circle cx="7.5" cy="8.5" r="1.2" />
    </>
  ),
  armario: (
    <>
      <path d="M12 8.5a2 2 0 1 1 2-2c0 1-2 1.4-2 3" />
      <path d="m12 9.5 8.6 6.2a1 1 0 0 1-.6 1.8H4a1 1 0 0 1-.6-1.8z" />
    </>
  ),
  recogida: <path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />,
  probador: <path d="M9 4 3 7l2 4 2-1v10h10V10l2 1 2-4-6-3a3 3 0 0 1-6 0z" />,
  nada: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m6.3 6.3 11.4 11.4" />
    </>
  ),
  gift: (
    <>
      <path d="M4 9h16v4H4zM5 13h14v7H5zM12 9v11" />
      <path d="M12 9C11 5.5 7 5.5 7 7.5S10 9 12 9zM12 9c1-3.5 5-3.5 5-1.5S14 9 12 9z" />
    </>
  ),
  turnLeft: <path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4" />,
  turnRight: <path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4h-4" />,
  offline: <path d="M3 3l18 18M5 12a10 10 0 0 1 3-2M19 12a10 10 0 0 0-6-3M8.5 15.5a5 5 0 0 1 7 0M12 19v.5" />,
  archive: <path d="M4 5h16v4H4zM5 9v10h14V9M10 13h4" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  warn: <path d="M12 4 3 20h18zM12 10v5M12 17.5v.5" />,
} satisfies Record<string, ReactElement>

export type PbIconName = keyof typeof GLYPHS

export function PbIcon({ name, className }: { name: PbIconName; className?: string }) {
  return (
    <svg className={`pb-ic${className ? ` ${className}` : ""}`} viewBox="0 0 24 24" aria-hidden="true">
      {GLYPHS[name]}
    </svg>
  )
}
