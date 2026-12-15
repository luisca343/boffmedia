import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { ApiErrorCode, userError } from '@/common/errors/user-error';
import {
  wigglypopBids,
  wigglypopListings,
  wigglypopMonCustody,
  wigglypopOffers,
  wigglypopReviews,
  wigglypopTradeOffers,
  wigglypopWatchlist,
  WigglypopBid,
  WIGGLYPOP_INCIDENT_REASONS,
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

/** Which side of a trade a player is on. The proposer offers a Pokémon; the owner lists one. */
export type TradeSide = 'proposer' | 'owner';

/** MySQL duplicate-key, however deep drizzle wrapped it (the error may sit on `cause`). */
function isDuplicateEntry(error: unknown): boolean {
  for (let e: any = error, i = 0; e && i < 5; e = e.cause, i++) {
    if (e.code === 'ER_DUP_ENTRY' || e.errno === 1062) return true;
  }
  return false;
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

  /** Both sides of the book: trades the player proposed and trades on listings they own. */
  async listTradesForUser(uuid: string): Promise<WigglypopTradeOffer[]> {
    const rows = await this.db
      .select({ trade: wigglypopTradeOffers })
      .from(wigglypopTradeOffers)
      .innerJoin(
        wigglypopListings,
        eq(wigglypopTradeOffers.listingId, wigglypopListings.id),
      )
      .where(
        or(
          eq(wigglypopTradeOffers.proposerUuid, uuid),
          eq(wigglypopListings.sellerUuid, uuid),
        ),
      )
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
   * Accepts a trade in ONE transaction (D31): the trade goes pendiente -> aceptada, the listing
   * goes activo -> reservado (it is no longer sold: a cancel can still put it back), and the
   * proposer's Pokémon gets the same custody lock row the seller's already has (same
   * listing_id, so they are released together). A proposer Pokémon that is locked elsewhere
   * trips the unique key and the whole accept rolls back as WP_ALREADY_LISTED. Every other
   * pending proposal on the listing is rejected here and returned for notifying.
   */
  async acceptTradeAtomic(
    tradeId: number,
    listingId: number,
  ): Promise<{
    trade: WigglypopTradeOffer;
    rejected: WigglypopTradeOffer[];
  }> {
    try {
      return await this.db.transaction(async (tx) => {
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

        const claimed = await transitionListingStatus(
          this.db,
          tx,
          listingId,
          ['activo'],
          'reservado',
        );
        if (claimed === 0) {
          throw new BadRequestException(
            'This listing is no longer available (already accepted or sold)',
          );
        }

        const rows = await tx
          .select()
          .from(wigglypopTradeOffers)
          .where(eq(wigglypopTradeOffers.id, tradeId));
        const trade = rows[0];

        await tx.insert(wigglypopMonCustody).values({
          sellerUuid: trade.proposerUuid,
          pokemonKey: trade.offeredPokemonKey,
          listingId,
        });

        const others = await tx
          .select()
          .from(wigglypopTradeOffers)
          .where(
            and(
              eq(wigglypopTradeOffers.listingId, listingId),
              eq(wigglypopTradeOffers.status, 'pendiente'),
              ne(wigglypopTradeOffers.id, tradeId),
            ),
          );
        if (others.length > 0) {
          await tx
            .update(wigglypopTradeOffers)
            .set({ status: 'rechazada', respondedAt: new Date() })
            .where(
              inArray(
                wigglypopTradeOffers.id,
                others.map((o) => o.id),
              ),
            );
        }
        return { trade, rejected: others };
      });
    } catch (error) {
      if (isDuplicateEntry(error)) {
        throw new ConflictException(
          userError(
            ApiErrorCode.WP_ALREADY_LISTED,
            'The offered Pokémon is already locked by another listing or trade',
          ),
        );
      }
      throw error;
    }
  }

  /**
   * «I handed mine over»: stamps this side's delivered_at, only while the trade is aceptada and
   * the side has not already marked. Returns rows moved (0 = refused, nothing written).
   */
  async markDeliveredIf(id: number, side: TradeSide): Promise<number> {
    const col =
      side === 'proposer'
        ? wigglypopTradeOffers.proposerDeliveredAt
        : wigglypopTradeOffers.ownerDeliveredAt;
    const [result] = await this.db
      .update(wigglypopTradeOffers)
      .set(
        side === 'proposer'
          ? { proposerDeliveredAt: new Date() }
          : { ownerDeliveredAt: new Date() },
      )
      .where(
        and(
          eq(wigglypopTradeOffers.id, id),
          eq(wigglypopTradeOffers.status, 'aceptada'),
          isNull(col),
        ),
      );
    return result.affectedRows;
  }

  /**
   * «I received theirs»: stamps this side's confirmed_at, only while the trade is aceptada, the
   * OTHER side already marked delivered, and this side has not confirmed yet. When that makes
   * both confirmed, the same transaction completes the trade and moves the listing
   * reservado -> vendido, which deletes both custody lock rows (a legacy accepted trade whose
   * listing is already vendido moves 0 listing rows and nothing else changes). Returns null
   * when refused.
   */
  async confirmReceivedAtomic(
    id: number,
    side: TradeSide,
  ): Promise<{ trade: WigglypopTradeOffer; completed: boolean } | null> {
    return this.db.transaction(async (tx) => {
      const ownCol =
        side === 'proposer'
          ? wigglypopTradeOffers.proposerConfirmedAt
          : wigglypopTradeOffers.ownerConfirmedAt;
      const otherDelivered =
        side === 'proposer'
          ? wigglypopTradeOffers.ownerDeliveredAt
          : wigglypopTradeOffers.proposerDeliveredAt;
      const [stamped] = await tx
        .update(wigglypopTradeOffers)
        .set(
          side === 'proposer'
            ? { proposerConfirmedAt: new Date() }
            : { ownerConfirmedAt: new Date() },
        )
        .where(
          and(
            eq(wigglypopTradeOffers.id, id),
            eq(wigglypopTradeOffers.status, 'aceptada'),
            isNotNull(otherDelivered),
            isNull(ownCol),
          ),
        );
      if (stamped.affectedRows === 0) return null;

      const [done] = await tx
        .update(wigglypopTradeOffers)
        .set({ status: 'completada', completedAt: new Date() })
        .where(
          and(
            eq(wigglypopTradeOffers.id, id),
            eq(wigglypopTradeOffers.status, 'aceptada'),
            isNotNull(wigglypopTradeOffers.proposerConfirmedAt),
            isNotNull(wigglypopTradeOffers.ownerConfirmedAt),
          ),
        );
      const rows = await tx
        .select()
        .from(wigglypopTradeOffers)
        .where(eq(wigglypopTradeOffers.id, id));
      const trade = rows[0];
      if (done.affectedRows > 0) {
        await transitionListingStatus(
          this.db,
          tx,
          trade.listingId,
          ['reservado'],
          'vendido',
          { soldAt: new Date() },
        );
      }
      return { trade, completed: done.affectedRows > 0 };
    });
  }

  /**
   * Cancels a trade before any hand-over. From `pendiente` only the status moves; from
   * `aceptada` the listing goes reservado -> activo and the proposer's lock row is deleted in
   * the same transaction (the seller's lock stays: the listing still holds that Pokémon).
   * Conditional on both delivered_at being NULL, so a delivery marked in between wins and this
   * returns null.
   */
  async cancelTradeAtomic(
    trade: WigglypopTradeOffer,
  ): Promise<WigglypopTradeOffer | null> {
    return this.db.transaction(async (tx) => {
      const [result] = await tx
        .update(wigglypopTradeOffers)
        .set({ status: 'cancelada', respondedAt: new Date() })
        .where(
          and(
            eq(wigglypopTradeOffers.id, trade.id),
            eq(wigglypopTradeOffers.status, trade.status),
            inArray(wigglypopTradeOffers.status, ['pendiente', 'aceptada']),
            isNull(wigglypopTradeOffers.proposerDeliveredAt),
            isNull(wigglypopTradeOffers.ownerDeliveredAt),
          ),
        );
      if (result.affectedRows === 0) return null;

      if (trade.status === 'aceptada') {
        await transitionListingStatus(
          this.db,
          tx,
          trade.listingId,
          ['reservado'],
          'activo',
        );
        await tx
          .delete(wigglypopMonCustody)
          .where(
            and(
              eq(wigglypopMonCustody.listingId, trade.listingId),
              eq(wigglypopMonCustody.sellerUuid, trade.proposerUuid),
              eq(wigglypopMonCustody.pokemonKey, trade.offeredPokemonKey),
            ),
          );
      }
      const rows = await tx
        .select()
        .from(wigglypopTradeOffers)
        .where(eq(wigglypopTradeOffers.id, trade.id));
      return rows[0];
    });
  }

  /**
   * Opens the trade's one incident: only from `aceptada`, only after a side marked delivered,
   * once. Moves the trade to `revision`. Returns rows moved.
   */
  async openTradeIncident(
    id: number,
    data: {
      reason: (typeof WIGGLYPOP_INCIDENT_REASONS)[number];
      text: string;
      openedBy: string;
    },
  ): Promise<number> {
    const [result] = await this.db
      .update(wigglypopTradeOffers)
      .set({
        status: 'revision',
        incidentReason: data.reason,
        incidentText: data.text,
        incidentOpenedBy: data.openedBy,
        incidentOpenedAt: new Date(),
      })
      .where(
        and(
          eq(wigglypopTradeOffers.id, id),
          eq(wigglypopTradeOffers.status, 'aceptada'),
          isNull(wigglypopTradeOffers.incidentOpenedAt),
          or(
            isNotNull(wigglypopTradeOffers.proposerDeliveredAt),
            isNotNull(wigglypopTradeOffers.ownerDeliveredAt),
          ),
        ),
      );
    return result.affectedRows;
  }

  /**
   * An admin closes the incident. The server holds no Pokémon, so this decides the trade's
   * final status and the listing's, nothing more: `liberar` completes the trade and sells the
   * listing; `devolver` cancels the trade and the listing (a cancelled listing releases both
   * custody locks, exactly as orders do). Only from `revision` WITH an incident, once.
   * Returns null when refused.
   */
  async resolveTradeIncident(
    trade: WigglypopTradeOffer,
    adminUuid: string,
    resolution: 'liberar' | 'devolver',
  ): Promise<WigglypopTradeOffer | null> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const [result] = await tx
        .update(wigglypopTradeOffers)
        .set({
          status: resolution === 'liberar' ? 'completada' : 'cancelada',
          incidentResolution: resolution,
          incidentResolvedBy: adminUuid,
          incidentResolvedAt: now,
          ...(resolution === 'liberar' ? { completedAt: now } : {}),
        })
        .where(
          and(
            eq(wigglypopTradeOffers.id, trade.id),
            eq(wigglypopTradeOffers.status, 'revision'),
            isNotNull(wigglypopTradeOffers.incidentOpenedAt),
            isNull(wigglypopTradeOffers.incidentResolvedAt),
          ),
        );
      if (result.affectedRows === 0) return null;

      if (resolution === 'liberar') {
        await transitionListingStatus(
          this.db,
          tx,
          trade.listingId,
          ['reservado'],
          'vendido',
          { soldAt: now },
        );
      } else {
        await transitionListingStatus(
          this.db,
          tx,
          trade.listingId,
          ['reservado', 'activo', 'pausado'],
          'cancelado',
        );
      }
      const rows = await tx
        .select()
        .from(wigglypopTradeOffers)
        .where(eq(wigglypopTradeOffers.id, trade.id));
      return rows[0];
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

  /** Who each reviewer reviewed on these orders: ONE query for any number of orders. */
  async findReviewedSellersByOrders(
    orderIds: number[],
  ): Promise<{ orderId: number; reviewerUuid: string; sellerUuid: string }[]> {
    if (orderIds.length === 0) return [];
    return this.db
      .select({
        orderId: wigglypopReviews.orderId,
        reviewerUuid: wigglypopReviews.reviewerUuid,
        sellerUuid: wigglypopReviews.sellerUuid,
      })
      .from(wigglypopReviews)
      .where(inArray(wigglypopReviews.orderId, orderIds));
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
