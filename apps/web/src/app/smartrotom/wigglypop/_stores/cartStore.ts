"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { WpListing } from "../_types/market.types"

/**
 * The cart.
 *
 * It is deliberately **client-only** — there is no cart table on the server. A cart
 * is an intention, not a commitment: nothing is reserved, no money moves, and the
 * listing you added can be bought out from under you by someone else. It only
 * becomes real at checkout, when `POST /orders` takes the whole thing in one escrow
 * payment. Persisting it to localStorage is what makes it survive a refresh without
 * inventing server state we would then have to reconcile.
 *
 * Consequence to keep in mind at the call sites: a cart line holds a **snapshot** of
 * the listing as it was when added. The Cesta re-reads the live listings by id
 * (`useListings({ ids })`, `_utils/cesta.ts`) and refuses to pay for anything that is
 * no longer `activo`; the fee is the server's (`useConfig`), never a constant here.
 */

/** The Cesta reads its lines by id in one request, and the API takes at most 50. */
export const CESTA_MAX = 50

export interface CartLine {
  /** The listing id, stringified. One line per listing — a Pokémon is unique. */
  key: string
  listing: WpListing
  qty: number
}

interface CartState {
  lines: CartLine[]
  add: (listing: WpListing, qty?: number) => void
  setQty: (key: string, qty: number) => void
  remove: (key: string) => void
  /** After a successful payment: the paid lines leave, the rest stay. */
  removeMany: (keys: string[]) => void
  clear: () => void
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],

      add: (listing, qty = 1) =>
        set((s) => {
          const key = String(listing.id)
          const existing = s.lines.find((l) => l.key === key)

          // A Pokémon and a bundle are single, indivisible things — adding one
          // twice is a no-op, not a quantity of two. Only item listings stack.
          if (existing) {
            if (listing.kind !== "item") return s
            const max = listing.items[0]?.qty ?? 999
            return {
              lines: s.lines.map((l) =>
                l.key === key ? { ...l, qty: Math.min(max, l.qty + qty) } : l,
              ),
            }
          }
          if (s.lines.length >= CESTA_MAX) return s
          return { lines: [...s.lines, { key, listing, qty }] }
        }),

      setQty: (key, qty) =>
        set((s) => ({
          lines: s.lines.map((l) => {
            if (l.key !== key) return l
            const max = l.listing.kind === "item" ? (l.listing.items[0]?.qty ?? 999) : 1
            return { ...l, qty: Math.max(1, Math.min(max, qty)) }
          }),
        })),

      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      removeMany: (keys) => set((s) => ({ lines: s.lines.filter((l) => !keys.includes(l.key)) })),
      clear: () => set({ lines: [] }),
    }),
    { name: "wigglypop-cart" },
  ),
)

/** Total units, counting an item line's quantity. Drives the nav badge. */
export const cartCount = (lines: CartLine[]): number =>
  lines.reduce((n, l) => n + (l.listing.kind === "item" ? l.qty : 1), 0)
