"use client"

import { create } from "zustand"
import type { FeedChip, FeedTab } from "../_types"

/**
 * Which nido the reader was looking at (Todo el nido or Siguiendo, and the type chip).
 * Kept out of the page's local state so it survives opening a pane and switching
 * columns and coming back: the reader returns to the same list, not to the default.
 */
interface NidoState {
  tab: FeedTab
  chip: FeedChip
  setTab: (tab: FeedTab) => void
  setChip: (chip: FeedChip) => void
}

export const useNidoStore = create<NidoState>((set) => ({
  tab: "parati",
  chip: "todo",
  setTab: (tab) => set({ tab }),
  setChip: (chip) => set({ chip }),
}))
