import {
  rotomGET,
  rotomGETOrThrow,
  rotomAuthedPOST,
  rotomAuthedPOSTOrThrow,
  rotomAuthedGETOrThrow,
  rotomAuthedDELETEOrThrow,
  rotomAuthedPUTOrThrow,
  rotomAuthedPATCHOrThrow,
  type ApiResponse,
} from "@/services/boffAPI"

/**
 * Wigglypop — the marketplace transport.
 *
 * Every non-GET uses `rotomAuthed*`: all 17 mutations sit behind
 * `GameOrUserAuthGuard` and need the session Bearer; every GET is `@Public()`.
 * The helpers also inject `body.server`, which MinecraftMiddleware requires.
 *
 * The Bearer gives the guard an identity, so `assertActsAsSelf`/`actingUuid`
 * now enforce ownership. Every actor field (sellerUuid, buyerUuid, bidderUuid,
 * proposerUuid, reviewerUuid, actorUuid) must be the caller's own uuid from
 * `useWpUuid()` — a counterparty's is a 403.
 *
 * Types are intentionally loose (`unknown`) at this boundary: the real models come
 * from `@boffmedia/shared` once `pnpm generate:shared` has run against the new
 * server DTOs, and `_hooks/queries.ts` is what maps them into the view-model in
 * `_types/market.types.ts`.
 */

/** `rotomGET/POST/PUT/PATCH/DELETE` already prefix `/smartrotom` — do NOT repeat it here. */
const BASE = "/wigglypop"

export interface ListingQuery {
  search?: string
  kind?: string
  format?: string
  rarities?: string[]
  /** Lowercase English type keys; a listing matches when any of its Pokémon has one of them. */
  types?: string[]
  /** One seller's listings (the vendedor profile). */
  sellerUuid?: string
  /** Public reads accept `activo` and `vendido` only; the server clamps anything else. */
  statuses?: string[]
  /** Exactly these listings, whatever their status (max 50): the Cesta reading its lines. */
  ids?: number[]
  shinyOnly?: boolean
  legendaryOnly?: boolean
  perfectOnly?: boolean
  priceMin?: number
  priceMax?: number
  sort?: string
  page?: number
  limit?: number
}

function qs(params: ListingQuery): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "" || v === false) continue
    // Repeated keys, not a comma-joined blob: NestJS's ValidationPipe parses
    // `rarities=raro&rarities=epico` into a string[] but a joined string into one item.
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, String(x)))
    else sp.append(k, String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ""
}

export class WigglypopService {
  // ── listings ───────────────────────────────────────────────────────────────
  static getListings<T>(q: ListingQuery = {}): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/listings${qs(q)}`)
  }
  static getListing<T>(id: number): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/listings/${id}`)
  }
  /** `idempotencyKey`: minted once per publish attempt; a retried POST returns the first listing. */
  static createListing<T>(body: unknown, idempotencyKey?: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(
      `${BASE}/listings`,
      body,
      idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    )
  }
  static updateListing<T>(id: number, body: unknown): Promise<T> {
    return rotomAuthedPATCHOrThrow<T>(`${BASE}/listings/${id}`, body)
  }
  /** Cancel: releases the PC lock and removes an `activo`/`pausado` listing (409 once reservado/vendido). */
  static deleteListing<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedDELETEOrThrow<T>(`${BASE}/listings/${id}`, { actorUuid })
  }
  /** The signed-in seller's own listings of ANY status, with counts per tab and the four KPIs. */
  static getPuesto<T>(q: { tab?: string; page?: number; limit?: number } = {}): Promise<T> {
    return rotomAuthedGETOrThrow<T>(`${BASE}/puesto${qs(q as ListingQuery)}`)
  }
  static getBids<T>(id: number): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/listings/${id}/bids`)
  }

  /** Derived from real completed sales. Comes back `[]` when there are fewer than 2. */
  static getPriceHistory<T>(dex: number): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/price-history/${dex}`)
  }

  /**
   * The item catalogue the seller declares FROM. There is no bag API on the game
   * server, so this — not the player's real inventory — is what the sell flow lists.
   */
  static getItemCatalog<T>(): Promise<ApiResponse<T>> {
    return rotomGET<T>(`${BASE}/item-catalog`)
  }
  static valuate<T>(body: unknown): Promise<ApiResponse<T>> {
    return rotomAuthedPOST<T>(`${BASE}/valuate`, body)
  }

  // ── watchlist ──────────────────────────────────────────────────────────────
  static getWatchlist<T>(uuid: string): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/watchlist/${uuid}`)
  }
  static toggleWatch<T>(uuid: string, listingId: number): Promise<T> {
    return rotomAuthedPUTOrThrow<T>(`${BASE}/watchlist`, { uuid, listingId })
  }

  // ── orders (the escrow flow) ───────────────────────────────────────────────
  /**
   * `idempotencyKey` is a `crypto.randomUUID()` minted once per buy-dialog open: a retried
   * POST returns the first order instead of charging twice (UNIQUE buyer + key on the server).
   */
  static createOrder<T>(
    body: {
      buyerUuid: string
      lines: Array<{ listingId: number; qty: number }>
    },
    idempotencyKey: string,
  ): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/orders`, body, { "Idempotency-Key": idempotencyKey })
  }
  /** One order, for its buyer, a line seller or a WINGULL2_ADMIN (404 for anyone else). */
  static getOrder<T>(id: number): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/orders/${id}`)
  }
  static getOrders<T>(uuid: string): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/orders/user/${uuid}`)
  }
  /** Seller: "I handed it over in-game." Manual-custody path only. */
  static markTransferred<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/orders/${id}/transferred`, { actorUuid })
  }
  /** Buyer: "I got it." THIS is what releases the escrow to the seller. */
  static confirmOrder<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/orders/${id}/confirm`, { actorUuid })
  }
  static cancelOrder<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/orders/${id}/cancel`, { actorUuid })
  }
  /** A party of a `transferido` order opens the one incident it may have; the order goes to `revision`. */
  static openIncident<T>(
    id: number,
    body: { actorUuid: string; reason: string; text: string },
  ): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/orders/${id}/incident`, body)
  }
  /** WINGULL2_ADMIN only: `liberar` pays the seller, `devolver` refunds the buyer. */
  static resolveIncident<T>(id: number, body: { resolution: string }): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/orders/${id}/resolve`, body)
  }

  // ── config ─────────────────────────────────────────────────────────────────
  /** Public. The server's own constants (fee rate, good-price band, incident text limits). */
  static getConfig<T>(): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/config`)
  }

  // ── auctions ───────────────────────────────────────────────────────────────
  static placeBid<T>(body: {
    listingId: number
    bidderUuid: string
    amount: number
  }): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/bids`, body)
  }

  // ── offers ─────────────────────────────────────────────────────────────────
  static createOffer<T>(body: {
    listingId: number
    buyerUuid: string
    amount: number
    qty?: number
  }): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/offers`, body)
  }
  static getSellerOffers<T>(uuid: string): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/offers/seller/${uuid}`)
  }
  /** The viewer's offers on BOTH sides (as buyer and as listing seller). The path uuid is discarded server-side. */
  static getUserOffers<T>(uuid: string): Promise<T> {
    return rotomAuthedGETOrThrow<T>(`${BASE}/offers/user/${uuid}`)
  }
  /** One row per auction the viewer bid on: their top bid, the current bid, the outbid flag, status and end. */
  static getUserBids<T>(uuid: string): Promise<T> {
    return rotomAuthedGETOrThrow<T>(`${BASE}/bids/user/${uuid}`)
  }
  /** Seller: accept (creates the order at the offered price). Throws with the server's `WP_*` code. */
  static acceptOffer<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/offers/${id}/accept`, { actorUuid })
  }
  static rejectOffer<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/offers/${id}/reject`, { actorUuid })
  }
  /** Seller: answer a pending offer with a price of their own (status `contraoferta`). */
  static counterOffer<T>(id: number, body: { actorUuid: string; amount: number }): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/offers/${id}/counter`, body)
  }
  /** Buyer: take the offer back (also how a counter is declined). */
  static withdrawOffer<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/offers/${id}/withdraw`, { actorUuid })
  }
  /** Buyer: accept the seller's counter; creates the order at the counter price. */
  static acceptCounter<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/offers/${id}/accept-counter`, { actorUuid })
  }

  // ── trades ─────────────────────────────────────────────────────────────────
  /**
   * `offered` names a Pokémon of the proposer's own PC; the server re-reads the live PC and
   * snapshots it, so only the content hash and the slot travel. Throws with the server's `WP_*` code.
   */
  static createTrade<T>(body: {
    listingId: number
    proposerUuid: string
    offered: { pokemonKey: string; sourceBox: number; sourceIndex: number }
  }): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/trades`, body)
  }
  static getSellerTrades<T>(uuid: string): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/trades/seller/${uuid}`)
  }
  /** The viewer's trades on BOTH sides (proposer and listing owner). The path uuid is discarded server-side. */
  static getUserTrades<T>(uuid: string): Promise<T> {
    return rotomAuthedGETOrThrow<T>(`${BASE}/trades/user/${uuid}`)
  }
  /** One trade, for a party or a WINGULL2_ADMIN (an admin opening an incident from a notification). */
  static getTrade<T>(id: number): Promise<T> {
    return rotomAuthedGETOrThrow<T>(`${BASE}/trades/${id}`)
  }
  static acceptTrade<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/trades/${id}/accept`, { actorUuid })
  }
  static rejectTrade<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/trades/${id}/reject`, { actorUuid })
  }
  /** Either side: «Yo he entregado» (in the game, with /trade). */
  static markTradeDelivered<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/trades/${id}/delivered`, { actorUuid })
  }
  /** Either side: «Confirmar recepción». Both confirmed completes the trade. */
  static confirmTrade<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/trades/${id}/confirm`, { actorUuid })
  }
  /** Either side, only while nobody has marked a delivery (also how a proposer withdraws). */
  static cancelTrade<T>(id: number, actorUuid: string): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/trades/${id}/cancel`, { actorUuid })
  }
  /** A party opens the one incident the trade may have; it goes to `revision`. */
  static openTradeIncident<T>(
    id: number,
    body: { actorUuid: string; reason: string; text: string },
  ): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/trades/${id}/incident`, body)
  }
  /** WINGULL2_ADMIN only: `liberar` completes the trade (listing sold), `devolver` cancels it. No money or Pokémon moves. */
  static resolveTrade<T>(id: number, body: { resolution: string }): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/trades/${id}/resolve`, body)
  }

  // ── sellers ────────────────────────────────────────────────────────────────
  /** Rating/sales/reviews are DERIVED server-side from real orders — never seeded. */
  static getSeller<T>(uuid: string): Promise<T> {
    return rotomGETOrThrow<T>(`${BASE}/sellers/${uuid}`)
  }
  /** One review per (order, reviewer, seller); a repeat is refused. */
  static createReview<T>(body: {
    orderId: number
    reviewerUuid: string
    sellerUuid: string
    rating: number
    body?: string
  }): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/reviews`, body)
  }

  // ── saved searches («Lo busco») ────────────────────────────────────────────
  // Session-scoped: the server reads the owner from the Bearer, so no uuid in the URL.
  static getSavedSearches<T>(): Promise<T> {
    return rotomAuthedGETOrThrow<T>(`${BASE}/saved-searches`)
  }
  static createSavedSearch<T>(body: { userUuid: string; name: string; criteria: unknown; alerts: boolean }): Promise<T> {
    return rotomAuthedPOSTOrThrow<T>(`${BASE}/saved-searches`, body)
  }
  static updateSavedSearch<T>(id: number, body: { userUuid: string; name?: string; alerts?: boolean }): Promise<T> {
    return rotomAuthedPATCHOrThrow<T>(`${BASE}/saved-searches/${id}`, body)
  }
  static deleteSavedSearch<T>(id: number, userUuid: string): Promise<T> {
    return rotomAuthedDELETEOrThrow<T>(`${BASE}/saved-searches/${id}`, { userUuid })
  }
}
