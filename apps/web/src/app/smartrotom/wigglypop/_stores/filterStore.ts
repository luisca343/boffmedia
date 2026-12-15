"use client"

import { create } from "zustand"

/**
 * The filter rail's DRAFT, and nothing else.
 *
 * Every applied filter (search, formats, rarities, types, flags, price, sort, page, view)
 * lives in the URL — see `_hooks/useMarketUrl.ts` — so a market view is shareable and
 * Back closes the panel. What stays here is only what the rail holds while it is open on
 * a narrow screen (the drawer at `wpq-md`): the type chips and the price slider are
 * edited freely and committed to the URL together on «Aplicar», so dragging a slider
 * does not fire a request per tick.
 *
 * Not persisted, deliberately: a draft is a mood, not a preference.
 */

/** The top of the slider. Anything at the cap means "no ceiling", not "<= 60 000". */
export const PRICE_CAP = 60_000

interface RailDraft {
  /** Lowercase English type keys currently toggled in the rail. */
  types: string[]
  /** The slider position while it is being dragged; `PRICE_CAP` = no ceiling. */
  priceMax: number
  toggleType: (type: string) => void
  setPriceMax: (n: number) => void
  /** Load the draft from the applied URL state (rail opens, or the URL changed under it). */
  reset: (next?: { types?: string[]; priceMax?: number }) => void
}

export const useRailDraft = create<RailDraft>((set) => ({
  types: [],
  priceMax: PRICE_CAP,
  toggleType: (type) =>
    set((s) => ({
      types: s.types.includes(type) ? s.types.filter((x) => x !== type) : [...s.types, type],
    })),
  setPriceMax: (priceMax) => set({ priceMax }),
  reset: (next) => set({ types: next?.types ?? [], priceMax: next?.priceMax ?? PRICE_CAP }),
}))
