// API models come from @boffmedia/shared (generated from the API's OpenAPI by `pnpm generate:shared`).
export type {
  BidkeaPieceSize,
  BidkeaPiece,
  BidkeaCheckoutLine,
  BidkeaCheckoutResult,
  BidkeaSavedPiece,
  BidkeaPickupLine,
  BidkeaOrders,
  BidkeaSentGift,
  BidkeaEdition,
  BidkeaEditionMine,
} from "@boffmedia/shared"

/** A player from the directory (`GET /documents/players?q=`): the gift picker's results. */
export type { NotePlayer as BidkeaPlayer } from "@boffmedia/shared"

/**
 * POST /bidkea/checkout body (CheckoutBodyDto). A gift carries the picked player's uuid (`toUuid`,
 * the identity the server delivers to) and their name as shown. `expectedTotal` is the total the
 * player was shown: a new purchase at another total is refused with BIDKEA_PRICE_CHANGED (RF-26).
 */
export interface CheckoutBody {
  key: string
  lines: { slug: string; qty: number }[]
  expectedTotal: number
  gift?: { to: string; toUuid?: string; note?: string }
}


// The ambientes manifest is a static file written by scripts/tools/build-bidkea-assets.mjs
// (public/smartrotom/bidkea/ambientes.json), not an API model.

/** One numbered line of an ambiente: a piece and how many copies stand in the room. */
export interface BidkeaAmbienteRow {
  n: number
  slug: string
  /** The file's name and description, for a piece the live catalogue no longer lists. */
  name: string
  description: string
  qty: number
}

/** A numbered tag on one copy: its point in the scene, and the same point on the still (0..1). */
export interface BidkeaAmbienteTag {
  n: number
  slug: string
  at: [number, number, number]
  still: [number, number]
}

export interface BidkeaAmbiente {
  slug: string
  name: string
  description: string
  featured: boolean
  room: { w: number; d: number }
  rows: BidkeaAmbienteRow[]
  tags: BidkeaAmbienteTag[]
  bounds: { min: [number, number, number]; max: [number, number, number] }
  still: { width: number; height: number }
}

export interface BidkeaAmbientesManifest {
  ambientes: BidkeaAmbiente[]
}
