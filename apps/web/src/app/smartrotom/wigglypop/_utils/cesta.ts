import type { WpListing } from "../_types/market.types"
import type { CartLine } from "../_stores/cartStore"
import { protection } from "./pricing"

/**
 * The Cesta's maths. Pure: the saved lines and the live listings (read by `ids[]`, so
 * sold, paused and cancelled rows come back too) go in; what can be paid and what cannot
 * comes out. A cart line is a snapshot, so every number shown or charged here is the LIVE
 * one when the listing was found.
 */

/** Why a line cannot be paid: `gone` = the server no longer returns it, or it changed shape. */
export type CestaReason = "vendido" | "pausado" | "cancelado" | "gone"

export interface CestaLine {
  /** The cart key (listing id, stringified). */
  key: string
  id: number
  /** The live listing when the server returned it, else the snapshot saved with the line. */
  listing: WpListing
  /** Units to buy: an item line is clamped to the live stock; everything else is 1. */
  qty: number
  /** Price of one unit (an item's unit price, else the ask). */
  unit: number
  total: number
  available: boolean
  reason: CestaReason | null
}

function reasonOf(live: WpListing | undefined): CestaReason | null {
  if (!live) return "gone"
  // `reservado` = an order already holds it: for the buyer it is as gone as sold.
  if (live.status === "vendido" || live.status === "reservado") return "vendido"
  if (live.status === "pausado") return "pausado"
  if (live.status === "cancelado") return "cancelado"
  // Only fixed-price listings can sit in a basket; anything else changed under the line.
  if (live.format !== "fixed") return "gone"
  if (live.kind === "item" && (live.items[0]?.qty ?? 0) < 1) return "vendido"
  return null
}

/**
 * Mark each saved line against the live listings. `live` undefined (still loading) keeps
 * every line available on its snapshot: the caller shows its own «checking» state.
 */
export function resolveCesta(lines: CartLine[], live: WpListing[] | undefined): CestaLine[] {
  const byId = new Map((live ?? []).map((l) => [l.id, l]))
  return lines.map((line) => {
    const id = line.listing.id
    const found = live ? byId.get(id) : line.listing
    const reason = live ? reasonOf(found) : null
    const listing = found ?? line.listing
    const isItem = listing.kind === "item"
    const stock = isItem ? (listing.items[0]?.qty ?? line.qty) : 1
    const qty = isItem ? Math.max(1, Math.min(stock, line.qty)) : 1
    const unit = isItem ? (listing.items[0]?.unitPrice ?? listing.price) : listing.price
    return {
      key: line.key,
      id,
      listing,
      qty,
      unit,
      total: unit * qty,
      available: reason === null,
      reason,
    }
  })
}

export interface CestaTotals {
  /** Units that can be paid (an item line counts its quantity). */
  count: number
  sellers: number
  subtotal: number
  fee: number
  total: number
  /** Lines that cannot be paid: not charged, removable. */
  gone: number
}

export function cestaTotals(lines: CestaLine[], feeRate: number): CestaTotals {
  const ok = lines.filter((l) => l.available)
  const subtotal = ok.reduce((n, l) => n + l.total, 0)
  const fee = protection(subtotal, feeRate)
  return {
    count: ok.reduce((n, l) => n + (l.listing.kind === "item" ? l.qty : 1), 0),
    sellers: new Set(ok.map((l) => l.listing.seller.uuid)).size,
    subtotal,
    fee,
    total: subtotal + fee,
    gone: lines.length - ok.length,
  }
}

/** The lines the single POST pays: only the available ones, with the live quantity. */
export function payableLines(lines: CestaLine[]): Array<{ listingId: number; qty: number }> {
  return lines.filter((l) => l.available).map((l) => ({ listingId: l.id, qty: l.qty }))
}

/** What stays in the cart after paying: everything that was NOT paid (the unavailable lines). */
export function afterPay(cart: CartLine[], paid: Array<{ listingId: number }>): CartLine[] {
  const gone = new Set(paid.map((p) => String(p.listingId)))
  return cart.filter((l) => !gone.has(l.key))
}
