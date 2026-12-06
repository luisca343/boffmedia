// Plain data (no directive, node-importable): the cut ladder the Bases and
// Patrones specimens draw. geometry-ladder.test.ts pins it to `cutLadder` in
// @boffmedia/tailwind-config/base, so a rung added to the config cannot go
// unshown. Class strings are written out in full so Tailwind generates them.

export const GEOMETRY_LADDER = {
  chamfer: ["0", "4", "8", "12", "16"],
  corner: ["12", "16"],
  slant: ["4", "8", "12", "16"],
  seal: ["4", "8", "12"],
} as const

export type GeometryFamily = keyof typeof GEOMETRY_LADDER

/** Shape + stroke + rung classes for each rung of each family. */
export const GEOMETRY_CLASS: Record<GeometryFamily, Record<string, string>> = {
  chamfer: {
    "0": "cut-tag cut-tag-edge chamfer-0",
    "4": "cut-tag cut-tag-edge chamfer-4",
    "8": "cut-tag cut-tag-edge chamfer-8",
    "12": "cut-tag cut-tag-edge chamfer-12",
    "16": "cut-tag cut-tag-edge chamfer-16",
  },
  corner: {
    "12": "cut-corner cut-corner-edge corner-12",
    "16": "cut-corner cut-corner-edge corner-16",
  },
  slant: {
    "4": "cut cut-edge-slant slant-4",
    "8": "cut cut-edge-slant slant-8",
    "12": "cut cut-edge-slant slant-12",
    "16": "cut cut-edge-slant slant-16",
  },
  seal: {
    "4": "cut-seal cut-seal-edge seal-4",
    "8": "cut-seal cut-seal-edge seal-8",
    "12": "cut-seal cut-seal-edge seal-12",
  },
}

export interface GeometryRole {
  /** `square` has no ladder: it is the absence of a cut. */
  family: GeometryFamily | "square"
  name: string
  role: string
}

/** One job per shape. Order is the order of the table. */
export const GEOMETRY_ROLES: readonly GeometryRole[] = [
  { family: "chamfer", name: "Chaflán inferior derecho", role: "Controles pulsados o rellenos: botones, campos, chips." },
  { family: "corner", name: "Esquina superior derecha", role: "Contenedores: paneles, tarjetas, barras." },
  { family: "slant", name: "Inclinación", role: "Solo etiquetas de estado." },
  { family: "seal", name: "Sello", role: "Cajas de icono." },
  { family: "square", name: "Recto", role: "Tiras unidas: segmentos y pasos." },
]
