import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, desc, eq, gt, inArray, ne, or, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  wigglypopBids,
  wigglypopListings,
  wigglypopOffers,
  wigglypopReviews,
  wigglypopTradeOffers,
  wigglypopWatchlist,
  WigglypopBid,
  WigglypopOffer,
  WigglypopReview,
  WigglypopTradeOffer,
} from '@/_db/schema/SmartRotomWigglypop';
import { transitionListingStatus } from './wigglypop-listings.repository';

/** Offer states that still wait for someone to answer. */
export const OPEN_OFFER_STATUSES = ['pendiente', 'contraoferta'] as const;

/** One row per auction the player bid on: their best bid next to where the auction stands. */
export interface BidderAuctionRow {
  listingId: number;
  myTopBid: number;
  lastBidAt: Date;
}

export type PlaceBidResult =
  | { ok: true; bid: WigglypopBid }
  | {
      ok: false;
      reason: 'ended' | 'own' | 'too_low';
      /** The lowest bid that would be accepted right now (meaningful for 'too_low'). */
      minimum: number;
    };

/**
 * When an offer stops being answerable (D30): its own expires_at, or for legacy rows created
 * before the column existed, created_at + the TTL. Computed, never stored for old rows.
 */
export function effectiveOfferExpiry(
  offer: { expiresAt: Date | null; createdAt: Date },
  ttlHours: number,
): Date {
  return (
    offer.expiresAt ??
    new Date(offer.createdAt.getTime() + ttlHours * 3_600_000)
  );
}

@Injectable()
export class WigglypopTradingRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  // ─── Bids ───────────────────────────────────────────────────────────────────

  /**
   * THE bid (D8). One conditional UPDATE on the listing decides every race: it only matches while
   * the auction is open, the bidder is not the seller, and the amount clears the floor (the
   * asking price for the first bid, current + increment after). Two simultaneous bids cannot
   * both match, so currentBid and the bids count never lie. The bid row is written in the same
   * transaction; a loser gets a reason and the new minimum instead of a row.
   */
  async placeBidAtomic(
    listingId: number,
    bidderUuid: string,
    amount: number,
  ): Promise<PlaceBidResult> {
    return this.db.transaction(async (tx) => {
      const claimed = await tx
        .update(wigglypopListings)
        .set({
          currentBid: amount,
          bids: sql`${wigglypopListings.bids} + 1`,
        })
        .where(
          and(
            eq(wigglypopListings.id, listingId),
            eq(wigglypopListings.status, 'activo'),
            eq(wigglypopListings.format, 'auction'),
            gt(wigglypopListings.endsAt, new Date()),
            ne(wigglypopListings.sellerUuid, bidderUuid),
            or(
              and(
                eq(wigglypopListings.bids, 0),
                sql`${wigglypopListings.currentBid} <= ${amount}`,
              ),
              and(
                sql`${wigglypopListings.bids} > 0`,
                sql`${wigglypopListings.currentBid} + ${wigglypopListings.minIncrement} <= ${amount}`,
              ),
            ),
          ),
        );

      if (claimed[0].affectedRows === 0) {
        const rows = await tx
          .select()
          .from(wigglypopListings)
          .where(eq(wigglypopListings.id, listingId));
        const l = rows[0];
        if (
          !l ||
          l.status !== 'activo' ||
          l.format !== 'auction' ||
          !l.endsAt ||
          l.endsAt.getTime() <= Date.now()
        ) {
          return { ok: false, reason: 'ended', minimum: l?.currentBid ?? 0 };
        }
        const minimum =
          l.bids === 0 ? l.currentBid : l.currentBid + l.minIncrement;
        if (l.sellerUuid === bidderUuid) {
          return { ok: false, reason: 'own', minimum };
        }
        return { ok: false, reason: 'too_low', minimum };
      }

      const inserted = await tx
        .insert(wigglypopBids)
        .values({ listingId, bidderUuid, amount });
      const rows = await tx
        .select()
        .from(wigglypopBids)
        .where(eq(wigglypopBids.id, inserted[0].insertId));
      return { ok: true, bid: rows[0] };
    });
  }

  /** The auctions a player bid on, newest activity first: their best bid per listing. */
  async listBidsForUser(bidderUuid: string): Promise<BidderAuctionRow[]> {
    const rows = await this.db
      .select({
        listingId: wigglypopBids.listingId,
        myTopBid: sql<string>`MAX(${wigglypopBids.amount})`,
        lastBidAt: sql<Date>`MAX(${wigglypopBids.createdAt})`,
      })
      .from(wigglypopBids)
      .where(eq(wigglypopBids.bidderUuid, bidderUuid))
      .groupBy(wigglypopBids.listingId)
      .orderBy(desc(sql`MAX(${wigglypopBids.createdAt})`));
    return rows.map((r) => ({
      listingId: r.listingId,
      myTopBid: Number(r.myTopBid),
      lastBidAt: new Date(r.lastBidAt),
    }));
  }

  async listBids(listingId: number): Promise<WigglypopBid[]> {
    return this.db
      .select()
      .from(wigglypopBids)
      .where(eq(wigglypopBids.listingId, listingId))
      .orderBy(desc(wigglypopBids.amount), desc(wigglypopBids.createdAt));
  }

  /** The winner: the single highest bid, oldest first on a tie. */
  async findTopBid(listingId: number): Promise<WigglypopBid | null> {
    const rows = await this.db
      .select()
      .from(wigglypopBids)
      .where(eq(wigglypopBids.listingId, listingId))
      .orderBy(desc(wigglypopBids.amount), wigglypopBids.createdAt)
      .limit(1);
    return rows[0] ?? null;
  }

  /** Everyone who bid and did NOT win — one row each, for the outbid/lost notifications. */
  async findLosingBidders(
    listingId: number,
    winnerUuid: string,
  ): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ bidderUuid: wigglypopBids.bidderUuid })
      .from(wigglypopBids)
      .where(
        and(
          eq(wigglypopBids.listingId, listingId),
          ne(wigglypopBids.bidderUuid, winnerUuid),
        ),
      );
    return rows.map((r) => r.bidderUuid);
  }

  /** Everyone bidding on a listing other than the player who just bid — the outbid crowd. */
  async findOtherBidders(
    listingId: number,
    exceptUuid: string,
  ): Promise<string[]> {
    return this.findLosingBidders(listingId, exceptUuid);
  }

  // ─── Offers ─────────────────────────────────────────────────────────────────

  async createOffer(data: {
    listingId: number;
    buyerUuid: string;
    amount: number;
    qty: number;
    expiresAt: Date;
  }): Promise<WigglypopOffer> {
    const inserted = await this.db.insert(wigglypopOffers).values(data);
    return (await this.findOffer(inserted[0].insertId)) as WigglypopOffer;
  }

  async findOffer(id: number): Promise<WigglypopOffer | null> {
    const rows = await this.db
      .select()
      .from(wigglypopOffers)
      .where(eq(wigglypopOffers.id, id));
    return rows[0] ?? null;
  }

  /** Offers waiting on a given SELLER — joined through the listing, which owns the seller. */
  async findOffersForSeller(sellerUuid: string): Promise<WigglypopOffer[]> {
    const rows = await this.db
      .select({ offer: wigglypopOffers })
      .from(wigglypopOffers)
      .innerJoin(
        wigglypopListings,
        eq(wigglypopOffers.listingId, wigglypopListings.id),
      )
      .where(eq(wigglypopListings.sellerUuid, sellerUuid))
      .orderBy(desc(wigglypopOffers.createdAt));
    return rows.map((r) => r.offer);
  }

  /** Both sides of the book: offers the player made and offers on listings they sell. */
  async listOffersForUser(uuid: string): Promise<WigglypopOffer[]> {
    const rows = await this.db
      .select({ offer: wigglypopOffers })
      .from(wigglypopOffers)
      .innerJoin(
        wigglypopListings,
        eq(wigglypopOffers.listingId, wigglypopListings.id),
      )
      .where(
        or(
          eq(wigglypopOffers.buyerUuid, uuid),
          eq(wigglypopListings.sellerUuid, uuid),
        ),
      )
      .orderBy(desc(wigglypopOffers.createdAt));
    return rows.map((r) => r.offer);
  }

  /** The buyer's offer on this listing that still waits for an answer, if any. */
  async findPendingOffer(
    buyerUuid: string,
    listingId: number,
  ): Promise<WigglypopOffer | null> {
    const rows = await this.db
      .select()
      .from(wigglypopOffers)
      .where(
        and(
          eq(wigglypopOffers.buyerUuid, buyerUuid),
          eq(wigglypopOffers.listingId, listingId),
          inArray(wigglypopOffers.status, [...OPEN_OFFER_STATUSES]),
        ),
      );
    return rows[0] ?? null;
  }

  async setOfferStatus(id: number, status: string): Promise<WigglypopOffer> {
    await this.db
      .update(wigglypopOffers)
      .set({ status, respondedAt: new Date() })
      .where(eq(wigglypopOffers.id, id));
    return (await this.findOffer(id)) as WigglypopOffer;
  }

  /** Moves an offer to `to` only if it is still in one of the `from` states. True when it moved. */
  async setOfferStatusIf(
    id: number,
    from: readonly string[],
    to: string,
  ): Promise<boolean> {
    const result = await this.db
      .update(wigglypopOffers)
      .set({ status: to, respondedAt: new Date() })
      .where(
        and(
          eq(wigglypopOffers.id, id),
          inArray(wigglypopOffers.status, [...from]),
        ),
      );
    return result[0].affectedRows > 0;
  }

  /**
   * The seller's counter: only from `pendiente`, so two clicks (or a withdraw in between) cannot
   * both win. The counter gets its own answer window, so the buyer is not handed an offer that
   * is about to lapse. True when it was written.
   */
  async counterOffer(
    id: number,
    counterAmount: number,
    expiresAt: Date,
  ): Promise<boolean> {
    const result = await this.db
      .update(wigglypopOffers)
      .set({
        status: 'contraoferta',
        counterAmount,
        counteredAt: new Date(),
        expiresAt,
      })
      .where(
        and(
          eq(wigglypopOffers.id, id),
          eq(wigglypopOffers.status, 'pendiente'),
        ),
      );
    return result[0].affectedRows > 0;
  }

  /**
   * Expiry on first touch (D30): an open offer past its effective expiry is written `caducada`
   * by a conditional UPDATE and returned as such. Anything else comes back unchanged.
   */
  async expireIfDue(
    offer: WigglypopOffer,
    ttlHours: number,
    now: Date = new Date(),
  ): Promise<WigglypopOffer> {
    if (!(OPEN_OFFER_STATUSES as readonly string[]).includes(offer.status)) {
      return offer;
    }
    if (effectiveOfferExpiry(offer, ttlHours).getTime() > now.getTime()) {
      return offer;
    }
    await this.setOfferStatusIf(offer.id, OPEN_OFFER_STATUSES, 'caducada');
    return (await this.findOffer(offer.id)) ?? { ...offer, status: 'caducada' };
  }

  /** When a listing sells, every other open offer (pending or countered) on it is dead. */
  async rejectOtherPendingOffers(
    listingId: number,
    exceptOfferId: number,
  ): Promise<WigglypopOffer[]> {
    const pending = await this.db
      .select()
      .from(wigglypopOffers)
      .where(
        and(
          eq(wigglypopOffers.listingId, listingId),
          inArray(wigglypopOffers.status, [...OPEN_OFFER_STATUSES]),
          ne(wigglypopOffers.id, exceptOfferId),
        ),
      );
    if (pending.length === 0) return [];

    await this.db
      .update(wigglypopOffers)
      .set({ status: 'rechazada', respondedAt: new Date() })
      .where(
        inArray(
          wigglypopOffers.id,
          pending.map((o) => o.id),
        ),
      );
    return pending;
  }

  // ─── Trade offers ───────────────────────────────────────────────────────────

  async createTrade(data: {
    listingId: number;
    proposerUuid: string;
    offeredPokemonKey: string;
    offeredSnapshot: unknown;
  }): Promise<WigglypopTradeOffer> {
    const inserted = await this.db.insert(wigglypopTradeOffers).values(data);
    return (await this.findTrade(inserted[0].insertId)) as WigglypopTradeOffer;
  }

  async findTrade(id: number): Promise<WigglypopTradeOffer | null> {
    const rows = await this.db
      .select()
      .from(wigglypopTradeOffers)
      .where(eq(wigglypopTradeOffers.id, id));
    return rows[0] ?? null;
  }

  async findTradesForSeller(
    sellerUuid: string,
  ): Promise<WigglypopTradeOffer[]> {
    const rows = await this.db
      .select({ trade: wigglypopTradeOffers })
      .from(wigglypopTradeOffers)
      .innerJoin(
        wigglypopListings,
        eq(wigglypopTradeOffers.listingId, wigglypopListings.id),
      )
      .where(eq(wigglypopListings.sellerUuid, sellerUuid))
      .orderBy(desc(wigglypopTradeOffers.createdAt));
    return rows.map((r) => r.trade);
  }

  async setTradeStatus(
    id: number,
    status: string,
  ): Promise<WigglypopTradeOffer> {
    await this.db
      .update(wigglypopTradeOffers)
      .set({ status, respondedAt: new Date() })
      .where(eq(wigglypopTradeOffers.id, id));
    return (await this.findTrade(id)) as WigglypopTradeOffer;
  }

  /**
   * Atomically accepts a trade and marks the listing sold in a single transaction.
   * Two concurrent acceptTrade calls on different trades for the SAME listing will
   * race; the first wins with an atomic claim of the listing from 'activo' → 'vendido',
   * and the second fails with an affectedRows === 0 check, triggering a rollback and
   * the "no longer available" error.
   */
  async acceptTradeAtomic(
    tradeId: number,
    listingId: number,
  ): Promise<WigglypopTradeOffer> {
    return this.db.transaction(async (tx) => {
      // Atomically claim the trade offer from 'pendiente' to 'aceptada'.
      const tradeResult = await tx
        .update(wigglypopTradeOffers)
        .set({ status: 'aceptada', respondedAt: new Date() })
        .where(
          and(
            eq(wigglypopTradeOffers.id, tradeId),
            eq(wigglypopTradeOffers.status, 'pendiente'),
          ),
        );

      if (tradeResult[0].affectedRows === 0) {
        throw new BadRequestException(
          'This trade is no longer available (already accepted or rejected)',
        );
      }

      // Atomically claim the listing from 'activo' to 'vendido'. The shared transition also
      // deletes the seller's custody lock in this same transaction (defect b: acceptTrade
      // marked the listing sold and left the Pokémon locked forever).
      const claimed = await transitionListingStatus(
        this.db,
        tx,
        listingId,
        ['activo'],
        'vendido',
      );

      if (claimed === 0) {
        throw new BadRequestException(
          'This listing is no longer available (already accepted or sold)',
        );
      }

      return (await this.findTrade(tradeId)) as WigglypopTradeOffer;
    });
  }

  // ─── Watchlist ──────────────────────────────────────────────────────────────

  async setWatching(
    userUuid: string,
    listingId: number,
    watching: boolean,
  ): Promise<boolean> {
    if (!watching) {
      await this.db
        .delete(wigglypopWatchlist)
        .where(
          and(
            eq(wigglypopWatchlist.userUuid, userUuid),
            eq(wigglypopWatchlist.listingId, listingId),
          ),
        );
      return false;
    }

    // Leans on the (user_uuid, listing_id) UNIQUE index: two concurrent watch clicks race to
    // the same row and the loser is a no-op rather than a duplicate.
    await this.db
      .insert(wigglypopWatchlist)
      .values({ userUuid, listingId })
      .onDuplicateKeyUpdate({ set: { listingId } });
    return true;
  }

  async findWatchedListingIds(userUuid: string): Promise<number[]> {
    const rows = await this.db
      .select({ listingId: wigglypopWatchlist.listingId })
      .from(wigglypopWatchlist)
      .where(eq(wigglypopWatchlist.userUuid, userUuid))
      .orderBy(desc(wigglypopWatchlist.createdAt));
    return rows.map((r) => r.listingId);
  }

  /** Who is watching a listing — used to tell them when it sells or an auction is closing. */
  async findWatchers(listingId: number): Promise<string[]> {
    const rows = await this.db
      .select({ userUuid: wigglypopWatchlist.userUuid })
      .from(wigglypopWatchlist)
      .where(eq(wigglypopWatchlist.listingId, listingId));
    return rows.map((r) => r.userUuid);
  }

  // ─── Reviews ────────────────────────────────────────────────────────────────

  async createReview(data: {
    orderId: number;
    reviewerUuid: string;
    sellerUuid: string;
    rating: number;
    body?: string | null;
  }): Promise<WigglypopReview> {
    const inserted = await this.db.insert(wigglypopReviews).values(data);
    const rows = await this.db
      .select()
      .from(wigglypopReviews)
      .where(eq(wigglypopReviews.id, inserted[0].insertId));
    return rows[0];
  }

  async findReviewsForSeller(sellerUuid: string): Promise<WigglypopReview[]> {
    return this.db
      .select()
      .from(wigglypopReviews)
      .where(eq(wigglypopReviews.sellerUuid, sellerUuid))
      .orderBy(desc(wigglypopReviews.createdAt));
  }

  /** The review this reviewer already left for this seller on this order, if any. */
  async findExistingReview(
    orderId: number,
    reviewerUuid: string,
    sellerUuid: string,
  ): Promise<WigglypopReview | null> {
    const rows = await this.db
      .select()
      .from(wigglypopReviews)
      .where(
        and(
          eq(wigglypopReviews.orderId, orderId),
          eq(wigglypopReviews.reviewerUuid, reviewerUuid),
          eq(wigglypopReviews.sellerUuid, sellerUuid),
        ),
      );
    return rows[0] ?? null;
  }

  /**
   * Mean rating over real reviews, or null when there are none. Deliberately NOT defaulted to
   * 5 or 0 — a seller nobody has reviewed has no rating, and the API must say so.
   */
  async sellerRating(
    sellerUuid: string,
  ): Promise<{ rating: number | null; count: number }> {
    const rows = await this.db
      .select({
        avg: sql<string | null>`AVG(${wigglypopReviews.rating})`,
        count: sql<number>`count(*)`,
      })
      .from(wigglypopReviews)
      .where(eq(wigglypopReviews.sellerUuid, sellerUuid));

    const count = Number(rows[0]?.count ?? 0);
    if (count === 0) return { rating: null, count: 0 };
    return {
      rating: Math.round(Number(rows[0].avg) * 10) / 10,
      count,
    };
  }
}
