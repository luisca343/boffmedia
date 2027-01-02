import type { ReactElement, SVGProps } from "react"
import { makeIconComponent, type IconGlyph } from "@/components/smartrotom/behavior/makeIconComponent"

// The «Boletín oficial» glyph set, ported from the approved prototype (24x24, stroke only). The `.ic`
// class (kit, scoped under `.gb-app`) owns size, stroke and colour, so the component stays sizeless.
function glyph(...shapes: ReactElement[]): IconGlyph {
  return function BoletinGlyph(props) {
    return (
      <svg viewBox="0 0 24 24" {...(props as SVGProps<SVGSVGElement>)}>
        {shapes}
      </svg>
    )
  }
}

const MAP = {
  portada: glyph(<path key="0" d="M4 5h16v14H4zM4 9h16M8 13h8M8 16h5" />),
  tramites: glyph(<path key="0" d="M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6" />),
  empleo: glyph(<path key="0" d="M4 8h16v11H4zM9 8V5h6v3M4 13h16M12 12v3" />),
  tablon: glyph(<path key="0" d="M4 4h16v13H4zM9 21l3-4 3 4M8 8h8M8 12h5" />),
  sebusca: glyph(<circle key="0" cx="12" cy="12" r="8" />, <circle key="1" cx="12" cy="12" r="3" />, <path key="2" d="M12 2v4M12 18v4M2 12h4M18 12h4" />),
  subastas: glyph(<path key="0" d="m13 5 6 6M10 8l6 6M11.500 6.500l-5 5 6 6 5-5M8 16l-5 5M14 21h7" />),
  eventos: glyph(<path key="0" d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8" />),
  consultas: glyph(<path key="0" d="M4 13h16v7H4zM8 13V5h8v8M10 9l2 2 3-4" />),
  normativa: glyph(<path key="0" d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6" />),
  registro: glyph(<path key="0" d="M3 6h18v12H3z" />, <circle key="1" cx="9" cy="11" r="2" />, <path key="2" d="M6 15.500c.6-1.500 5.400-1.500 6 0M15 10h3M15 13h3" />),
  mapa: glyph(<path key="0" d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />),
  bandeja: glyph(<path key="0" d="M4 13l3-8h10l3 8v6H4zM4 13h5a3 3 0 0 0 6 0h5" />),
  casos: glyph(<path key="0" d="M3 7h7l2 2h9v10H3zM3 11h18" />),
  servicio: glyph(<path key="0" d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6zM9.500 12l2 2 3.500-4" />),
  catastro: glyph(<path key="0" d="M4 4h16v16H4zM4 10h7V4M11 10v10M11 15h9" />),
  hacienda: glyph(<path key="0" d="M3 10 12 4l9 6zM6 10v7M10 10v7M14 10v7M18 10v7M3 20h18" />),
  poblacion: glyph(<circle key="0" cx="9" cy="9" r="3" />, <path key="1" d="M3 19c0-3 2.500-5 6-5s6 2 6 5" />, <circle key="2" cx="17" cy="8" r="2.500" />, <path key="3" d="M16 14c3 0 5 1.800 5 4.500" />),
  publicar: glyph(<path key="0" d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />),
  auditoria: glyph(<path key="0" d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3" />),
  jugadores: glyph(<path key="0" d="M4 6h16v12H4z" />, <path key="1" d="M8 10h2v2H8zM14 10h2v2h-2zM10 14h4" />),
  megafonia: glyph(<path key="0" d="M4 10v4h3l8 4V6l-8 4zM18 9a4 4 0 0 1 0 6" />),
  senal: glyph(<path key="0" d="M12 21V4M6 5h11l3 3-3 3H6zM12 13h6" />),
  skins: glyph(<path key="0" d="M8 4h8v8H8zM6 13h12v8H6zM10 7h.01M14 7h.01" />),
  rendimiento: glyph(<path key="0" d="M3 12h4l2-6 4 12 2-6h6" />),
  search: glyph(<circle key="0" cx="11" cy="11" r="6.500" />, <path key="1" d="m16 16 5 5" />),
  lock: glyph(<path key="0" d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3" />),
  back: glyph(<path key="0" d="M15 5l-7 7 7 7" />),
  close: glyph(<path key="0" d="M6 6l12 12M18 6 6 18" />),
  check: glyph(<path key="0" d="m5 12 5 5 9-10" />),
  offline: glyph(<path key="0" d="M3 9a14 14 0 0 1 18 0M6.500 12.500a9 9 0 0 1 11 0M10 16a4 4 0 0 1 4 0M4 4l16 16" />),
  plus: glyph(<path key="0" d="M12 5v14M5 12h14" />),
  pin: glyph(<path key="0" d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" />),
  clock: glyph(<circle key="0" cx="12" cy="12" r="8.500" />, <path key="1" d="M12 7v5l3 2" />),
  coin: glyph(<circle key="0" cx="12" cy="12" r="8.500" />, <path key="1" d="M9.500 16V8h3a2.500 2.500 0 0 1 0 5h-3M8 15h5" />),
  arrow: glyph(<path key="0" d="M5 12h14M13 6l6 6-6 6" />),
  ext: glyph(<path key="0" d="M14 5h5v5M19 5l-8 8M11 7H5v12h12v-6" />),
  eye: glyph(<path key="0" d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" />, <circle key="1" cx="12" cy="12" r="2.500" />),
  bell: glyph(<path key="0" d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" />),
  move: glyph(<path key="0" d="M12 3v18M3 12h18M12 3 9 6M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />),
  trash: glyph(<path key="0" d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />),
  edit: glyph(<path key="0" d="M4 20h4L19 9l-4-4L4 16z" />),
  warn: glyph(<path key="0" d="M12 4 2.500 20h19zM12 10v4M12 17h.01" />),
  info: glyph(<circle key="0" cx="12" cy="12" r="8.500" />, <path key="1" d="M12 11v5M12 8h.01" />),
  arrowUp: glyph(<path key="0" d="M12 19V5M6 11l6-6 6 6" />),
  arrowLeft: glyph(<path key="0" d="M19 12H5M11 18l-6-6 6-6" />),
  arrowRight: glyph(<path key="0" d="M5 12h14M13 6l6 6-6 6" />),
  arrowDown: glyph(<path key="0" d="M12 5v14M6 13l6 6 6-6" />),
  send: glyph(<path key="0" d="M4 12 20 4l-6 16-3-6z" />, <path key="1" d="M11 14 20 4" />),
  pause: glyph(<path key="0" d="M8 5v14M16 5v14" />),
  play: glyph(<path key="0" d="M7 5l12 7-12 7z" />),
  shield: glyph(<path key="0" d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z" />),
  badge: glyph(<circle key="0" cx="12" cy="9" r="4" />, <path key="1" d="M8.5 12.5 7 21l5-2.5 5 2.5-1.5-8.5" />),
  gavel: glyph(<path key="0" d="M14 4l6 6-3 3-6-6zM4 20l7-7M9 13l-5 5 2 2 5-5" />),
  calendar: glyph(<rect key="0" x="4" y="5" width="16" height="15" />, <path key="1" d="M4 10h16M9 3v4M15 3v4" />),
  chart: glyph(<path key="0" d="M4 20h16M7 16V10M12 16V6M17 16v-4" />),
  user: glyph(<circle key="0" cx="12" cy="8" r="4" />, <path key="1" d="M4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5" />),
  unpin: glyph(<path key="0" d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7M4 4l16 16" />),
} as const satisfies Record<string, IconGlyph>

export type IconName = keyof typeof MAP

export const Icon = makeIconComponent(MAP, {
  sizeless: true,
  className: (c) => (c ? `ic ${c}` : "ic"),
})
