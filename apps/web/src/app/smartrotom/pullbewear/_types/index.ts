/**
 * Pull&Bewear response shapes, typed locally until `pnpm generate:shared` writes the Pb* models
 * (the same arrangement as Taxi's money hooks). They mirror `entities/pullbewear.entity.ts`.
 */
export const PB_SLOTS = ["cabeza", "torso", "piernas", "pies"] as const
export type PbSlot = (typeof PB_SLOTS)[number]

export type PbSaleState = "upcoming" | "on" | "ended"

export interface PbCollection {
  id: string
  name: string
  accent: string
  saleState: PbSaleState
  daysLeft: number | null
  saleEnd: string | null
}

export interface PbGarment {
  id: string
  collectionId: string
  slot: PbSlot
  name: string
  ref: string
  description: string
  price: number
  asset: string
}

export interface PbSetItem {
  garmentId: string
  /** What this piece costs when buying it completes the set. */
  share: number
}

export interface PbSet {
  id: string
  collectionId: string
  name: string
  ref: string
  price: number
  items: PbSetItem[]
}

export interface PbCatalogue {
  collections: PbCollection[]
  garments: PbGarment[]
  /** Absent from a server that predates the sets: read it through `setsOf`. */
  sets?: PbSet[]
}

export interface PbQuoteSet {
  setId: string
  /** Saved against the list prices; never negative. */
  saved: number
}

/** `invalid`: a gift to oneself, to nobody, or of a garment no longer sold. */
export type PbLineStatus = "ok" | "owned" | "ended" | "unknown" | "invalid"

export interface PbQuoteLine {
  garmentId: string
  /** Recipient uuid; absent on a line the caller keeps. */
  giftTo?: string
  status: PbLineStatus
  price: number
  listPrice: number
}

export interface PbQuote {
  lines: PbQuoteLine[]
  total: number
  sets?: PbQuoteSet[]
  balance: number
}

export interface PbTicketLine {
  garmentId: string
  name: string
  pricePaid: number
  /** Recipient uuid and name when the line was a gift. */
  giftTo?: string | null
  giftToName?: string | null
}

export interface PbTicket {
  ticketNumber: number
  lines: PbTicketLine[]
  total: number
  sets?: PbQuoteSet[]
  balanceAfter: number
  replayed: boolean
}

export interface PbWardrobeItem {
  garmentId: string
  origin: "compra" | "regalo"
  createdAt: string
  pricePaid: number
  inventoryId: number | null
  state: "pending" | "delivered"
  deliveredAt: string | null
  /** Who gave it, and the note they left, when `origin` is `regalo`. */
  giverName?: string | null
  note?: string | null
}

/** A saved garment (the heart), newest first. */
export interface PbSavedItem {
  garmentId: string
  savedAt: string
}

/** A player found by name, off the existing note-sharing search. */
export interface PbPlayer {
  uuid: string
  name: string
}

/** A garment in the basket that someone else will own. */
export interface GiftLine {
  garmentId: string
  /** Recipient uuid. */
  to: string
  /** Recipient name, for the lines and the ticket. */
  name: string
  /** At most `NOTE_MAX` characters; empty when none. */
  note: string
}

export const NOTE_MAX = 80
