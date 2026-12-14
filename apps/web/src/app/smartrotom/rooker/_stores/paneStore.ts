"use client"

import { create } from "zustand"

/**
 * The panes that have no URL: the composer, Pantalla and the profile editor. They are
 * state, not addresses (a draft or a settings sheet is not something to link to), and
 * they sit on top of whatever the `p` search param shows.
 *
 * `depth` counts the history entries THIS app pushed for the URL pane since the column
 * was entered. It is what lets Volver choose between history.back() (we made the entry)
 * and dropping `p` (the reader arrived on a deep link, so back would leave Rooker).
 */
export type Overlay = "compose" | "pantalla" | "editar"

interface PaneState {
  overlay: Overlay | null
  depth: number
  openOverlay: (o: Overlay) => void
  closeOverlay: () => void
  setDepth: (n: number) => void
}

export const usePaneStore = create<PaneState>((set) => ({
  overlay: null,
  depth: 0,
  openOverlay: (overlay) => set({ overlay }),
  closeOverlay: () => set({ overlay: null }),
  setDepth: (depth) => set({ depth: Math.max(0, depth) }),
}))
