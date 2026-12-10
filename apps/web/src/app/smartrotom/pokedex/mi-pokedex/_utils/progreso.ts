/**
 * The pages of Progreso (RF-44..RF-46) and the pure rules of the region page. The selected page lives in
 * `?pagina=` (OI-04): resumen, g{n} (a region), seguimiento, diario, dias, objetivos, hitos. An unknown or
 * malformed value is Resumen, never an error.
 */

export const FLAT_PAGES = ["resumen", "seguimiento", "diario", "dias", "objetivos", "hitos"] as const
export type FlatPage = (typeof FLAT_PAGES)[number]

export type Pagina = { kind: "flat"; page: FlatPage } | { kind: "region"; gen: number }

export const RESUMEN: Pagina = { kind: "flat", page: "resumen" }

export function parsePagina(raw: string | null | undefined): Pagina {
  if (!raw) return RESUMEN
  if ((FLAT_PAGES as readonly string[]).includes(raw)) return { kind: "flat", page: raw as FlatPage }
  const region = /^g([1-9]\d{0,3})$/.exec(raw)
  if (region) return { kind: "region", gen: Number(region[1]) }
  return RESUMEN
}

export function paginaParam(pagina: Pagina): string {
  return pagina.kind === "region" ? `g${pagina.gen}` : pagina.page
}

export function samePagina(a: Pagina, b: Pagina): boolean {
  return paginaParam(a) === paginaParam(b)
}

export type DexState = "caught" | "seen" | "unseen"

export type RegionCell = { dex: number; state: DexState }

/** The numbered living dex of a region: every species of the generation in dex order with its state. */
export function regionCells(
  species: readonly { dex: number; generation?: number | string | null }[],
  gen: number,
  caught: ReadonlySet<number>,
  seen: ReadonlySet<number>,
): RegionCell[] {
  return species
    .filter((p) => Number(p.generation) === gen)
    .map((p) => ({ dex: p.dex, state: (caught.has(p.dex) ? "caught" : seen.has(p.dex) ? "seen" : "unseen") as DexState }))
    .sort((a, b) => a.dex - b.dex)
}

/** The next species after `fromDex` that is not caught, wrapping to the start; null when the region is complete. */
export function nextMissing(cells: readonly RegionCell[], fromDex: number | null): RegionCell | null {
  if (cells.length === 0) return null
  const start = fromDex === null ? -1 : cells.findIndex((c) => c.dex === fromDex)
  for (let step = 1; step <= cells.length; step++) {
    const cell = cells[(start + step + cells.length) % cells.length]
    if (cell.state !== "caught" && cell.dex !== fromDex) return cell
  }
  return null
}

/** The cell a grid arrow lands on; `cols` is the number of cells in a row. Stays put at an edge. */
export function moveInGrid(index: number, key: string, cols: number, length: number): number {
  const step = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : key === "ArrowUp" ? -cols : key === "ArrowDown" ? cols : 0
  if (key === "Home") return 0
  if (key === "End") return length - 1
  const next = index + step
  return next < 0 || next >= length ? index : next
}
