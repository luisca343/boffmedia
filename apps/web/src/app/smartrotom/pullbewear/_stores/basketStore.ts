"use client"

import { create } from "zustand"
import type { GiftLine, PbQuote, PbTicket } from "../_types"
import { addLine, applyQuote, defaultKey, emptyBasket, putGift, removeGift, removeLine, type Basket } from "../_utils/basket"

const STORAGE_PREFIX = "pullbewear.cesta.v1."

function storageKey(uuid: string): string {
  return `${STORAGE_PREFIX}${uuid}`
}

function readSaved(uuid: string): Basket | null {
  try {
    const raw = window.localStorage.getItem(storageKey(uuid))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Basket>
    if (!Array.isArray(parsed.lines) || typeof parsed.key !== "string") return null
    const gifts = Array.isArray(parsed.gifts) ? parsed.gifts : []
    return {
      lines: parsed.lines.filter((id): id is string => typeof id === "string"),
      gifts: gifts.filter(
        (g): g is GiftLine =>
          g != null && typeof g.garmentId === "string" && typeof g.to === "string" && typeof g.name === "string" && typeof g.note === "string",
      ),
      key: parsed.key,
    }
  } catch {
    return null
  }
}

function persist(uuid: string | null, basket: Basket) {
  if (!uuid) return
  try {
    window.localStorage.setItem(storageKey(uuid), JSON.stringify(basket))
  } catch {
    // Private mode or a full quota: the basket still works for this visit.
  }
}

/** The gift sheet's request: the garment, and what it replaces when it edits or converts a line. */
export interface GiftDraft {
  garmentId: string
  /** A gift line being changed. */
  editing: GiftLine | null
  /** A line the player keeps that becomes the gift. */
  fromOwn: boolean
}

interface BasketState {
  /** Whose basket this is; `null` for a guest, whose basket is never written down. */
  uuid: string | null
  basket: Basket
  cestaOpen: boolean
  /** The shell's search box; the Tienda filters by it. */
  query: string
  /** The garment shown in the side panel. */
  openGarmentId: string | null
  /** The set shown in the side panel. Never open together with a garment. */
  openSetId: string | null
  /** The gift sheet, when open. */
  giftDraft: GiftDraft | null
  /** The ticket of the payment just made; the Cesta shows it until dismissed. */
  receipt: PbTicket | null
  /** Reads the saved basket of `uuid`. Runs in an effect: there is no localStorage on the server. */
  setQuery: (query: string) => void
  hydrate: (uuid: string | null) => void
  add: (garmentId: string) => void
  remove: (garmentId: string) => void
  openGift: (garmentId: string, opts?: { editing?: GiftLine; fromOwn?: boolean }) => void
  closeGift: () => void
  /** Confirms the gift sheet: adds the gift, replacing the line it edits or converts. */
  commitGift: (gift: GiftLine) => void
  removeGift: (garmentId: string, to: string) => void
  /** Drops owned lines named by a quote; returns their ids so the caller can say so. */
  applyQuote: (quote: PbQuote) => string[]
  /** A fresh key for the same lines: only after the server refused the old key for different lines. */
  rekey: () => void
  /** A payment went through: the basket empties (new key) and the ticket shows. */
  paid: (ticket: PbTicket) => void
  openCesta: () => void
  closeCesta: () => void
  openGarment: (garmentId: string) => void
  closeGarment: () => void
  openSet: (setId: string) => void
  closeSet: () => void
}

export const useBasketStore = create<BasketState>((set, get) => {
  const commit = (basket: Basket) => {
    persist(get().uuid, basket)
    set({ basket })
  }
  return {
    uuid: null,
    basket: emptyBasket(),
    cestaOpen: false,
    query: "",
    openGarmentId: null,
    openSetId: null,
    receipt: null,
    giftDraft: null,
    setQuery: (query) => set({ query }),
    hydrate: (uuid) => {
      if (get().uuid === uuid) return
      const saved = uuid ? readSaved(uuid) : null
      set({ uuid, basket: saved ?? emptyBasket() })
    },
    add: (garmentId) => commit(addLine(get().basket, garmentId)),
    remove: (garmentId) => commit(removeLine(get().basket, garmentId)),
    openGift: (garmentId, opts) => set({ giftDraft: { garmentId, editing: opts?.editing ?? null, fromOwn: opts?.fromOwn ?? false } }),
    closeGift: () => set({ giftDraft: null }),
    commitGift: (gift) => {
      const draft = get().giftDraft
      let next = get().basket
      if (draft?.fromOwn) next = removeLine(next, gift.garmentId)
      next = putGift(next, gift, draft?.editing)
      commit(next)
      set({ giftDraft: null })
    },
    removeGift: (garmentId, to) => commit(removeGift(get().basket, garmentId, to)),
    applyQuote: (quote) => {
      const res = applyQuote(get().basket, quote)
      if (res.basket !== get().basket) commit(res.basket)
      return res.removedOwned
    },
    rekey: () => commit({ ...get().basket, key: defaultKey() }),
    paid: (ticket) => {
      commit(emptyBasket())
      set({ receipt: ticket })
    },
    openCesta: () => set({ cestaOpen: true, openGarmentId: null, openSetId: null }),
    closeCesta: () => set({ cestaOpen: false, receipt: null }),
    openGarment: (garmentId) => set({ openGarmentId: garmentId, openSetId: null, cestaOpen: false }),
    closeGarment: () => set({ openGarmentId: null }),
    openSet: (setId) => set({ openSetId: setId, openGarmentId: null, cestaOpen: false }),
    closeSet: () => set({ openSetId: null }),
  }
})
