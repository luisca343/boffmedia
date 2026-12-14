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

export interface PbCatalogue {
  collections: PbCollection[]
  garments: PbGarment[]
}

export type PbLineStatus = "ok" | "owned" | "ended" | "unknown"

export interface PbQuoteLine {
  garmentId: string
  status: PbLineStatus
  price: number
  listPrice: number
}

export interface PbQuote {
  lines: PbQuoteLine[]
  total: number
  balance: number
}

export interface PbTicketLine {
  garmentId: string
  name: string
  pricePaid: number
}

export interface PbTicket {
  ticketNumber: number
  lines: PbTicketLine[]
  total: number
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
}
