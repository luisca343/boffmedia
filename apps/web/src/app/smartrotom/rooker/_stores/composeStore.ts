"use client"

import { create } from "zustand"
import type { RookerPost } from "../_types"
import type { RookerPlace } from "../_utils/place"

/**
 * What the composer is writing. The composer itself is an overlay pane (paneStore); this
 * holds the draft so closing the pane — or the connection dropping mid-publish — never
 * loses the text. It is reset only after a publish succeeds (`reset`).
 *
 * One attachment per trino: a capture, a battle, a photo, a place or a poll. A capture or a battle carries enough
 * of the picked row to draw its preview without a second request. A quote is not an attachment
 * and may sit next to one.
 */
export type DraftAttachment =
  | { kind: "capture"; id: number; pokemonId: number; form: string; palette: string; shiny: boolean }
  | { kind: "battle"; id: number; side1: string; side2: string; winner: string | null; createdAt: string | null }
  /** Foto: already uploaded; `url` is what the API handed back and the trino will name as `mediaUrl`. */
  | { kind: "photo"; url: string }
  /** Lugar: read from the game when the player pressed «Mi posición actual». */
  | { kind: "place"; place: RookerPlace }

/** The poll as the composer will send it: `options` already trimmed and filled, 2 to 4 of them. */
export interface DraftPoll {
  options: string[]
  duration: "1d" | "3d" | "1w"
}

export interface ReplyTarget {
  id: number
  handle: string | null
}

export interface Draft {
  text: string
  attachment: DraftAttachment | null
  replyTo: ReplyTarget | null
  /** Citar: the whole trino being quoted, kept so the embed draws with no second request. */
  quote: RookerPost | null
  poll: DraftPoll | null
}

interface ComposeState extends Draft {
  setText: (text: string) => void
  setAttachment: (attachment: DraftAttachment | null) => void
  setQuote: (quote: RookerPost | null) => void
  setPoll: (poll: DraftPoll | null) => void
  /**
   * Replying to another trino than the one the draft answers starts a fresh draft:
   * keeping the old words under a different parent is how a reply lands on the wrong trino.
   */
  startReply: (to: ReplyTarget) => void
  /** Quoting another trino than the one the draft quotes starts a fresh draft, for the same reason as a reply. */
  startQuote: (post: RookerPost) => void
  /** A new trino keeps a plain draft, but drops the reply or quote context of a leftover draft. */
  startNew: () => void
  reset: () => void
}

const EMPTY: Draft = {
  text: "",
  attachment: null,
  replyTo: null,
  quote: null,
  poll: null,
}

export const useComposeStore = create<ComposeState>((set, get) => ({
  ...EMPTY,
  setText: (text) => set({ text }),
  setAttachment: (attachment) => set({ attachment }),
  setQuote: (quote) => set({ quote }),
  setPoll: (poll) => set({ poll }),
  startReply: (to) => {
    if (get().replyTo?.id === to.id) return
    set({ ...EMPTY, replyTo: to })
  },
  startQuote: (post) => {
    if (get().quote?.id === post.id) return
    set({ ...EMPTY, quote: post })
  },
  startNew: () => {
    if (get().replyTo || get().quote) set({ ...EMPTY })
  },
  reset: () => set({ ...EMPTY }),
}))

export const hasDraft = (d: Pick<Draft, "text" | "attachment"> & Partial<Pick<Draft, "quote" | "poll">>) =>
  d.text.trim().length > 0 || d.attachment !== null || (d.quote ?? null) !== null || (d.poll ?? null) !== null
