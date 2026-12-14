// Mirrors apps/api/src/api/smartrotom/bidkea/dto; replaced by the @boffmedia/shared models after `pnpm generate:shared` (SL1-T38).

export interface BidkeaPieceSize {
  w: number
  h: number
  d: number
}

export interface BidkeaPiece {
  slug: string
  name: string
  description: string
  room: string
  price: number
  size: BidkeaPieceSize
  code: string
  order: number
  skinType: string
}

export interface BidkeaCheckoutLine {
  slug: string
  name: string
  qty: number
  unitPrice: number
}

export interface BidkeaCheckoutResult {
  orderCode: string
  lines: BidkeaCheckoutLine[]
  total: number
  balanceAfter: number
  replayed: boolean
}

export interface BidkeaPickupLine {
  orderCode: string
  slug: string
  name: string
  qty: number
  paidAt: string | null
  deliveredAt: string | null
}

export interface BidkeaOrders {
  pending: BidkeaPickupLine[]
  delivered: BidkeaPickupLine[]
}

export interface CheckoutBody {
  key: string
  lines: { slug: string; qty: number }[]
}
