import { create } from "zustand"
import { PB_SLOTS, type PbCatalogue, type PbGarment, type PbSlot } from "../_types"
import { priceMissing } from "./sets"
import { isArchived, onSale } from "./shop"

/** What is on the figure: one garment id per body part, or nothing. Never saved anywhere. */
export type Look = Record<PbSlot, string | null>

export function emptyLook(): Look {
  return { cabeza: null, torso: null, piernas: null, pies: null }
}

/** Puts `garmentId` on `slot` (or clears it with `null`). The same value returns the same object. */
export function wear(look: Look, slot: PbSlot, garmentId: string | null): Look {
  return look[slot] === garmentId ? look : { ...look, [slot]: garmentId }
}

/** The garments actually worn, in body order. An id the catalogue no longer has, or one filed under another slot, is dropped. */
export function wornGarments(look: Look, garments: PbGarment[]): PbGarment[] {
  const byId = new Map(garments.map((g) => [g.id, g]))
  const out: PbGarment[] = []
  for (const slot of PB_SLOTS) {
    const id = look[slot]
    const g = id ? byId.get(id) : undefined
    if (g && g.slot === slot) out.push(g)
  }
  return out
}

export interface LookSummary {
  /** Pieces worn. */
  worn: number
  /** Worn pieces the player already owns. */
  owned: number
  /** Worn pieces that are not owned and can still be bought: the ones the footer adds to the Cesta. */
  missing: PbGarment[]
  /** Worn pieces not owned whose collection has ended: listed apart, never summed, never added to the Cesta. */
  archived: PbGarment[]
  /** What `missing` costs, with the set price where it completes a set. Owned pieces are never summed. */
  total: number
}

/**
 * Pure summary of a look against what the player owns. A piece that is not owned and whose
 * collection is not on sale cannot be bought, so it is worn (you can see it) but is neither in
 * `missing` nor in the total.
 */
export function summarize(look: Look, owned: ReadonlySet<string>, catalogue: Pick<PbCatalogue, "collections" | "garments" | "sets">): LookSummary {
  const worn = wornGarments(look, catalogue.garments)
  const sale = new Map(catalogue.collections.map((c) => [c.id, onSale(c)]))
  const missing = worn.filter((g) => !owned.has(g.id) && sale.get(g.collectionId) === true)
  const ended = new Map(catalogue.collections.map((c) => [c.id, isArchived(c)]))
  return {
    archived: worn.filter((g) => !owned.has(g.id) && ended.get(g.collectionId) === true),
    worn: worn.length,
    owned: worn.filter((g) => owned.has(g.id)).length,
    missing,
    total: priceMissing(
      missing.map((g) => g.id),
      owned,
      catalogue,
    ),
  }
}

/** The price of what is worn and not yet yours. */
export function missingTotal(look: Look, owned: ReadonlySet<string>, catalogue: Pick<PbCatalogue, "collections" | "garments" | "sets">): number {
  return summarize(look, owned, catalogue).total
}

interface LookState {
  look: Look
  wear: (slot: PbSlot, garmentId: string | null) => void
  clear: () => void
}

/** In memory only: it survives moving between sections, not a reload. There are no saved looks. */
export const useLookStore = create<LookState>((set) => ({
  look: emptyLook(),
  wear: (slot, garmentId) => set((s) => ({ look: wear(s.look, slot, garmentId) })),
  clear: () => set({ look: emptyLook() }),
}))
