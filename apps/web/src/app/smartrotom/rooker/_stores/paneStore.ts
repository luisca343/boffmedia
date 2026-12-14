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
export type Overlay = "compose" | "pantalla" | "editar" | "denuncia"

/** The trino being reported (and who wrote it, for «Bloquear también»). */
export interface ReportTarget {
  postId: number
  authorUuid: string
  authorName: string
}

interface PaneState {
  overlay: Overlay | null
  /** Set while the `denuncia` overlay is open. */
  report: ReportTarget | null
  depth: number
  openOverlay: (o: Overlay) => void
  openReport: (target: ReportTarget) => void
  closeOverlay: () => void
  setDepth: (n: number) => void
}

export const usePaneStore = create<PaneState>((set) => ({
  overlay: null,
  report: null,
  depth: 0,
  openOverlay: (overlay) => set({ overlay }),
  openReport: (report) => set({ overlay: "denuncia", report }),
  closeOverlay: () => set({ overlay: null, report: null }),
  setDepth: (depth) => set({ depth: Math.max(0, depth) }),
}))
