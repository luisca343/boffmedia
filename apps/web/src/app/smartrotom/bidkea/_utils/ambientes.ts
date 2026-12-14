import type { BidkeaAmbiente, BidkeaAmbienteRow } from "../_hooks/apiTypes"
import type { PricedPiece } from "./cesta"

/** A row with today's piece: `null` when the live catalogue no longer lists it (dimmed, RF-56). */
export interface AmbienteLine<T extends PricedPiece> {
  row: BidkeaAmbienteRow
  piece: T | null
  /** qty × today's price; 0 for a piece off sale. */
  total: number
}

/**
 * An ambiente priced from the live catalogue: «N piezas» and the sum count only what can be bought
 * (a piece taken off sale after the build stays in the scene and the list, dimmed, out of both).
 */
export function priceAmbiente<T extends PricedPiece>(ambiente: BidkeaAmbiente, catalogue: readonly T[]) {
  const live = new Map(catalogue.map((piece) => [piece.slug, piece]))
  const lines: AmbienteLine<T>[] = ambiente.rows.map((row) => {
    const piece = live.get(row.slug) ?? null
    return { row, piece, total: piece ? piece.price * row.qty : 0 }
  })
  const available = lines.filter((line) => line.piece)
  return {
    lines,
    count: available.reduce((sum, line) => sum + line.row.qty, 0),
    total: available.reduce((sum, line) => sum + line.total, 0),
  }
}

/** «Ambiente destacado»: the one marked featured, else the first in the file (RF-54). */
export function featuredAmbiente(ambientes: readonly BidkeaAmbiente[]): BidkeaAmbiente | null {
  return ambientes.find((ambiente) => ambiente.featured) ?? ambientes[0] ?? null
}

/** The first ambiente (file order) a piece stands in, for «Está en el ambiente» (RF-57). */
export function ambienteOf(ambientes: readonly BidkeaAmbiente[], slug: string): BidkeaAmbiente | null {
  return ambientes.find((ambiente) => ambiente.rows.some((row) => row.slug === slug)) ?? null
}
