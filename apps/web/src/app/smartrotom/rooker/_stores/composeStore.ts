"use client"

import { create } from "zustand"

/**
 * What the composer is writing. The composer itself is an overlay pane (paneStore); this
 * holds the draft so closing the pane — or the connection dropping mid-publish — never
 * loses the text. It is reset only after a publish succeeds (`reset`).
 *
 * One attachment per trino: a capture or a battle, carried with enough of the picked row
 * to draw its preview without a second request.
 */
export type DraftAttachment =
  | { kind: "capture"; id: number; pokemonId: number; form: string; palette: string; shiny: boolean }
  | { kind: "battle"; id: number; side1: string; side2: string; winner: string | null; createdAt: string | null }

export interface ReplyTarget {
  id: number
  handle: string | null
}

export interface Draft {
  text: string
  attachment: DraftAttachment | null
  replyTo: ReplyTarget | null
}

interface ComposeState extends Draft {
  setText: (text: string) => void
  setAttachment: (attachment: DraftAttachment | null) => void
  /**
   * Replying to another trino than the one the draft answers starts a fresh draft:
   * keeping the old words under a different parent is how a reply lands on the wrong trino.
   */
  startReply: (to: ReplyTarget) => void
  /** A new trino keeps a plain draft, but drops the reply context of a leftover reply draft. */
  startNew: () => void
  reset: () => void
}

const EMPTY: Draft = { text: "", attachment: null, replyTo: null }

export const useComposeStore = create<ComposeState>((set, get) => ({
  ...EMPTY,
  setText: (text) => set({ text }),
  setAttachment: (attachment) => set({ attachment }),
  startReply: (to) => {
    if (get().replyTo?.id === to.id) return
    set({ ...EMPTY, replyTo: to })
  },
  startNew: () => {
    if (get().replyTo) set({ ...EMPTY })
  },
  reset: () => set({ ...EMPTY }),
}))

export const hasDraft = (d: Pick<Draft, "text" | "attachment">) => d.text.trim().length > 0 || d.attachment !== null
