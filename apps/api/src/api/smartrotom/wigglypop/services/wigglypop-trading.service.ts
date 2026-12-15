import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import {
  effectiveOfferExpiry,
  OPEN_OFFER_STATUSES,
  WigglypopTradingRepository,
} from '../repositories/wigglypop-trading.repository';
import { WigglypopOffer } from '@/_db/schema/SmartRotomWigglypop';
import { ApiErrorCode, userError } from '@/common/errors/user-error';
import { StarbankHouseAccountService } from '../../starbank/services/starbank-house-account.service';
import { WIGGLYPOP_CONFIG } from '../_shared/wigglypop.config';
import {
  ListingWithContents,
  WigglypopListingsRepository,
} from '../repositories/wigglypop-listings.repository';
import { WigglypopListingsService } from './wigglypop-listings.service';
import { WigglypopOrdersService } from './wigglypop-orders.service';
import { WigglypopNotifyService } from './wigglypop-notify.service';
import {
  CreateBidDto,
  CreateOfferDto,
  CreateTradeDto,
} from '../dto/wigglypop.dto';
import {
  WigglypopBidEntity,
  WigglypopMyBidEntity,
  WigglypopOfferEntity,
  WigglypopOrderEntity,
  WigglypopTradeOfferEntity,
} from '../entities/wigglypop.entity';

@Injectable()
export class WigglypopTradingService {
  constructor(
    private readonly logger: Logger,
    private readonly tradingRepository: WigglypopTradingRepository,
    private readonly listingsRepository: WigglypopListingsRepository,
    private readonly listingsService: WigglypopListingsService,
    private readonly ordersService: WigglypopOrdersService,
    private readonly notify: WigglypopNotifyService,
    private readonly houseAccounts: StarbankHouseAccountService,
  ) {}

  private async loadListing(id: number): Promise<ListingWithContents> {
    const listing = await this.listingsRepository.findById(id);
    if (!listing) throw new NotFoundException(`Listing ${id} not found`);
    return listing;
  }

  private async name(uuid: string): Promise<string | null> {
    return this.listingsRepository.findSellerUsername(uuid);
  }

  // ─── Bids ───────────────────────────────────────────────────────────────────

  /**
   * Places a bid on a live auction. No money is held — a bid is a promise, and it is the
   * auction closer that turns the winning one into a real, escrowed order. What IS checked is
   * that the bidder can cover it right now (Q3): a bid above the main balance is refused before
   * anything is written. A winner who spends the money meanwhile is the closer's failed-payment
   * path. The bid itself is decided by one conditional UPDATE (placeBidAtomic, D8).
   */
  async placeBid(dto: CreateBidDto): Promise<WigglypopBidEntity> {
    const listing = await this.loadListing(dto.listingId);

    if (listing.format !== 'auction') {
      throw new BadRequestException(`"${listing.title}" is not an auction`);
    }

    const balance = await this.houseAccounts.playerMainBalance(dto.bidderUuid);
    if (dto.amount > balance) {
      throw new BadRequestException(
        userError(
          ApiErrorCode.WP_INSUFFICIENT_FUNDS,
          `Bid ${dto.amount} is above the bidder's balance`,
        ),
      );
    }

    // Everyone already bidding is about to be outbid — captured BEFORE this bid lands, so the
    // new bidder is not told they outbid themselves.
    const outbid = await this.tradingRepository.findOtherBidders(
      dto.listingId,
      dto.bidderUuid,
    );

    const result = await this.tradingRepository.placeBidAtomic(
      dto.listingId,
      dto.bidderUuid,
      dto.amount,
    );

    if (!result.ok) {
      if (result.reason === 'ended') {
        throw new ConflictException(
          userError(
            ApiErrorCode.WP_AUCTION_ENDED,
            `Auction ${listing.code} is no longer accepting bids`,
          ),
        );
      }
      if (result.reason === 'own') {
        throw new ForbiddenException(
          userError(
            ApiErrorCode.WP_OWN_LISTING,
            'You cannot bid on your own auction',
            'No puedes pujar en tu propia subasta.',
          ),
        );
      }
      throw new ConflictException(
        userError(
          ApiErrorCode.WP_BID_TOO_LOW,
          `Your bid must be at least ${result.minimum}`,
          `Tu puja debe ser de al menos ${result.minimum}.`,
        ),
      );
    }
    const bid = result.bid;

    for (const uuid of outbid) {
      await this.notify.outbid(uuid, listing.id, listing.title, dto.amount);
    }

    return {
      id: bid.id,
      listingId: bid.listingId,
      bidder: {
        uuid: bid.bidderUuid,
        username: await this.name(bid.bidderUuid),
      },
      amount: bid.amount,
      createdAt: bid.createdAt,
    };
  }

  async listBids(listingId: number): Promise<WigglypopBidEntity[]> {
    const bids = await this.tradingRepository.listBids(listingId);

    const names = new Map<string, string | null>();
    for (const uuid of new Set(bids.map((b) => b.bidderUuid))) {
      names.set(uuid, await this.name(uuid));
    }

    return bids.map((b) => ({
      id: b.id,
      listingId: b.listingId,
      bidder: { uuid: b.bidderUuid, username: names.get(b.bidderUuid) ?? null },
      amount: b.amount,
      createdAt: b.createdAt,
    }));
  }

  /** The player's own bids: one row per auction, with where it stands now. */
  async listBidsForUser(uuid: string): Promise<WigglypopMyBidEntity[]> {
    const rows = await this.tradingRepository.listBidsForUser(uuid);
    const listings = await this.listingsRepository.findManyByIds(
      rows.map((r) => r.listingId),
    );
    const byId = new Map(listings.map((l) => [l.id, l]));

    const out: WigglypopMyBidEntity[] = [];
    for (const row of rows) {
      const listing = byId.get(row.listingId);
      if (!listing) continue;
      const leading = listing.bids > 0 && row.myTopBid >= listing.currentBid;
      out.push({
        listingId: row.listingId,
        myTopBid: row.myTopBid,
        currentBid: listing.currentBid,
        minNextBid:
          listing.bids === 0
            ? listing.currentBid
            : listing.currentBid + listing.minIncrement,
        bids: listing.bids,
        leading,
        outbid: !leading,
        status: listing.status,
        endsAt: listing.endsAt,
        lastBidAt: row.lastBidAt,
        listing: (await this.listingsService.toEntities([listing]))[0],
      });
    }
    return out;
  }

  // ─── Offers ─────────────────────────────────────────────────────────────────

  private readonly offerTtlHours = WIGGLYPOP_CONFIG.OFFER_TTL_HOURS;

  /** Loads an offer and writes `caducada` if it lapsed (D30): every touch goes through here. */
  private async loadOffer(id: number): Promise<WigglypopOffer> {
    const offer = await this.tradingRepository.findOffer(id);
    if (!offer) throw new NotFoundException(`Offer ${id} not found`);
    return this.tradingRepository.expireIfDue(offer, this.offerTtlHours);
  }

  private expired(offer: { id: number }): ConflictException {
    return new ConflictException(
      userError(ApiErrorCode.WP_OFFER_EXPIRED, `Offer ${offer.id} has expired`),
    );
  }

  async createOffer(dto: CreateOfferDto): Promise<WigglypopOfferEntity> {
    const listing = await this.loadListing(dto.listingId);

    if (listing.status !== 'activo') {
      throw new BadRequestException(
        `"${listing.title}" is no longer available (${listing.status})`,
      );
    }
    if (listing.sellerUuid === dto.buyerUuid) {
      throw new BadRequestException(
        'You cannot make an offer on your own listing',
      );
    }
    if (listing.format === 'auction') {
      throw new BadRequestException(
        'This is an auction — place a bid instead of an offer',
      );
    }

    // One open offer per buyer and listing: the dialog shows the existing one instead.
    const existing = await this.tradingRepository.findPendingOffer(
      dto.buyerUuid,
      dto.listingId,
    );
    if (existing) {
      const live = await this.tradingRepository.expireIfDue(
        existing,
        this.offerTtlHours,
      );
      if (live.status === 'pendiente' || live.status === 'contraoferta') {
        throw new ConflictException(
          'You already have an open offer on this listing',
        );
      }
    }

    const offer = await this.tradingRepository.createOffer({
      listingId: dto.listingId,
      buyerUuid: dto.buyerUuid,
      amount: dto.amount,
      qty: dto.qty ?? 1,
      expiresAt: new Date(Date.now() + this.offerTtlHours * 3_600_000),
    });

    await this.notify.offerReceived(
      listing.sellerUuid,
      offer.id,
      listing.title,
      dto.amount,
    );

    return this.toOfferEntity(offer, listing);
  }

  async listOffersForSeller(uuid: string): Promise<WigglypopOfferEntity[]> {
    const offers = await this.tradingRepository.findOffersForSeller(uuid);
    return this.hydrateOffers(offers);
  }

  /** Both sides of the book (offers I made and offers on my listings), effective status. */
  async listOffersForUser(uuid: string): Promise<WigglypopOfferEntity[]> {
    const offers = await this.tradingRepository.listOffersForUser(uuid);
    return this.hydrateOffers(offers);
  }

  private async hydrateOffers(
    offers: WigglypopOffer[],
  ): Promise<WigglypopOfferEntity[]> {
    const live = await Promise.all(
      offers.map((o) =>
        this.tradingRepository.expireIfDue(o, this.offerTtlHours),
      ),
    );
    const listings = await this.listingsRepository.findManyByIds(
      live.map((o) => o.listingId),
    );
    const byId = new Map(listings.map((l) => [l.id, l]));

    return Promise.all(
      live.map((o) => this.toOfferEntity(o, byId.get(o.listingId))),
    );
  }

  /**
   * Accepting an offer IS a purchase — it creates a real order at the offered price and runs it
   * through the same custody path as any other buy. There is no second settlement code path.
   */
  async acceptOffer(
    id: number,
    actorUuid?: string,
  ): Promise<WigglypopOrderEntity> {
    const offer = await this.loadOffer(id);

    const listing = await this.loadListing(offer.listingId);
    if (actorUuid && actorUuid !== listing.sellerUuid) {
      throw new ForbiddenException('Only the seller can accept this offer');
    }
    if (offer.status === 'caducada') throw this.expired(offer);
    if (offer.status !== 'pendiente') {
      throw new BadRequestException(`This offer is already ${offer.status}`);
    }

    return this.settleOfferAsOrder(offer, listing, offer.amount, 'accepted');
  }

  /**
   * The buyer accepts the seller's counter: an order at the COUNTER price, through the same
   * path as an accepted offer.
   */
  async acceptCounter(
    id: number,
    actorUuid?: string,
  ): Promise<WigglypopOrderEntity> {
    const offer = await this.loadOffer(id);
    if (actorUuid && actorUuid !== offer.buyerUuid) {
      throw new ForbiddenException('Only the buyer can accept a counter-offer');
    }
    if (offer.status === 'caducada') throw this.expired(offer);
    if (offer.status !== 'contraoferta' || offer.counterAmount == null) {
      throw new BadRequestException(
        'This offer has no counter-offer to accept',
      );
    }

    const listing = await this.loadListing(offer.listingId);
    return this.settleOfferAsOrder(
      offer,
      listing,
      offer.counterAmount,
      'counter',
    );
  }

  private async settleOfferAsOrder(
    offer: WigglypopOffer,
    listing: ListingWithContents,
    price: number,
    via: 'accepted' | 'counter',
  ): Promise<WigglypopOrderEntity> {
    if (listing.status !== 'activo') {
      throw new BadRequestException(
        `"${listing.title}" is no longer available (${listing.status})`,
      );
    }

    // The agreed price is what the buyer pays, so the listing is temporarily repriced to it
    // and the order is built from the listing exactly like any other buy. Doing it this way
    // means an accepted offer cannot drift away from what a normal purchase would charge.
    const originalPrice = listing.price;
    await this.listingsRepository.update(listing.id, { price });

    let order: WigglypopOrderEntity;
    try {
      order = await this.ordersService.create({
        buyerUuid: offer.buyerUuid,
        lines: [{ listingId: listing.id, qty: offer.qty }],
      } as any);
    } catch (error) {
      // The sale did not happen — put the asking price back rather than leaving the listing
      // silently repriced to a rejected offer.
      await this.listingsRepository.update(listing.id, {
        price: originalPrice,
      });
      throw error;
    }

    await this.tradingRepository.setOfferStatusIf(
      offer.id,
      OPEN_OFFER_STATUSES,
      'aceptada',
    );
    // A counter accepted by the buyer needs no message of its own: the order already told the
    // seller they sold.
    if (via === 'accepted') {
      await this.notify.offerAccepted(
        offer.buyerUuid,
        order.id,
        listing.title,
        price,
      );
    }

    // The listing is gone; every other open offer on it is dead.
    const rejected = await this.tradingRepository.rejectOtherPendingOffers(
      listing.id,
      offer.id,
    );
    for (const other of rejected) {
      await this.notify.offerRejected(other.buyerUuid, other.id, listing.title);
    }

    return order;
  }

  /**
   * Rejecting: the seller turns down a pending offer, or the buyer turns down the seller's
   * counter. The other side is told only when it is the buyer who is being answered.
   */
  async rejectOffer(
    id: number,
    actorUuid?: string,
  ): Promise<WigglypopOfferEntity> {
    const offer = await this.loadOffer(id);
    const listing = await this.loadListing(offer.listingId);

    if (offer.status === 'caducada') throw this.expired(offer);
    if (offer.status === 'contraoferta') {
      if (actorUuid && actorUuid !== offer.buyerUuid) {
        throw new ForbiddenException(
          'Only the buyer can reject a counter-offer',
        );
      }
    } else {
      if (actorUuid && actorUuid !== listing.sellerUuid) {
        throw new ForbiddenException('Only the seller can reject this offer');
      }
      if (offer.status !== 'pendiente') {
        throw new BadRequestException(`This offer is already ${offer.status}`);
      }
    }

    const moved = await this.tradingRepository.setOfferStatusIf(
      id,
      [offer.status],
      'rechazada',
    );
    if (!moved) {
      throw new ConflictException('This offer was just answered');
    }
    if (offer.status === 'pendiente') {
      await this.notify.offerRejected(offer.buyerUuid, offer.id, listing.title);
    }
    return this.toOfferEntity(
      (await this.tradingRepository.findOffer(id)) as WigglypopOffer,
      listing,
    );
  }

  /** The seller names a price instead of accepting or rejecting. Only from `pendiente`. */
  async counterOffer(
    id: number,
    amount: number,
    actorUuid?: string,
  ): Promise<WigglypopOfferEntity> {
    const offer = await this.loadOffer(id);
    const listing = await this.loadListing(offer.listingId);
    if (actorUuid && actorUuid !== listing.sellerUuid) {
      throw new ForbiddenException('Only the seller can counter this offer');
    }
    if (offer.status === 'caducada') throw this.expired(offer);
    if (offer.status !== 'pendiente') {
      throw new BadRequestException(`This offer is already ${offer.status}`);
    }
    if (listing.status !== 'activo') {
      throw new BadRequestException(
        `"${listing.title}" is no longer available (${listing.status})`,
      );
    }

    const moved = await this.tradingRepository.counterOffer(
      id,
      amount,
      new Date(Date.now() + this.offerTtlHours * 3_600_000),
    );
    if (!moved) {
      throw new ConflictException('This offer was just answered');
    }
    await this.notify.offerCountered(
      offer.buyerUuid,
      offer.id,
      listing.title,
      amount,
    );
    return this.toOfferEntity(
      (await this.tradingRepository.findOffer(id)) as WigglypopOffer,
      listing,
    );
  }

  /** Only the author (the buyer) can take an offer or a counter back. */
  async withdrawOffer(
    id: number,
    actorUuid?: string,
  ): Promise<WigglypopOfferEntity> {
    const offer = await this.loadOffer(id);
    if (actorUuid && actorUuid !== offer.buyerUuid) {
      throw new ForbiddenException('Only the author can withdraw this offer');
    }
    if (offer.status === 'caducada') throw this.expired(offer);
    if (!(OPEN_OFFER_STATUSES as readonly string[]).includes(offer.status)) {
      throw new BadRequestException(`This offer is already ${offer.status}`);
    }

    const moved = await this.tradingRepository.setOfferStatusIf(
      id,
      OPEN_OFFER_STATUSES,
      'retirada',
    );
    if (!moved) {
      throw new ConflictException('This offer was just answered');
    }
    const listing = await this.loadListing(offer.listingId);
    return this.toOfferEntity(
      (await this.tradingRepository.findOffer(id)) as WigglypopOffer,
      listing,
    );
  }

  private async toOfferEntity(
    offer: WigglypopOffer,
    listing?: ListingWithContents,
  ): Promise<WigglypopOfferEntity> {
    return {
      id: offer.id,
      listingId: offer.listingId,
      buyer: {
        uuid: offer.buyerUuid,
        username: await this.name(offer.buyerUuid),
      },
      amount: offer.amount,
      qty: offer.qty,
      status: offer.status,
      createdAt: offer.createdAt,
      respondedAt: offer.respondedAt,
      expiresAt: effectiveOfferExpiry(offer, this.offerTtlHours),
      counterAmount: offer.counterAmount ?? null,
      counteredAt: offer.counteredAt ?? null,
      listing: listing
        ? (await this.listingsService.toEntities([listing]))[0]
        : undefined,
    };
  }

  // ─── Trades ─────────────────────────────────────────────────────────────────

  /**
   * A trade proposal. The offered Pokémon is verified against the PROPOSER's live PC exactly
   * like a listed one — otherwise anyone could offer a mon they do not own.
   */
  async createTrade(dto: CreateTradeDto): Promise<WigglypopTradeOfferEntity> {
    const listing = await this.loadListing(dto.listingId);

    if (listing.format !== 'trade') {
      throw new BadRequestException(`"${listing.title}" is not open to trades`);
    }
    if (listing.status !== 'activo') {
      throw new BadRequestException(
        `"${listing.title}" is no longer available (${listing.status})`,
      );
    }
    if (listing.sellerUuid === dto.proposerUuid) {
      throw new BadRequestException('You cannot trade with yourself');
    }

    const verified = await this.listingsService.verifyMonInPc(
      dto.proposerUuid,
      dto.offered,
    );

    const trade = await this.tradingRepository.createTrade({
      listingId: dto.listingId,
      proposerUuid: dto.proposerUuid,
      offeredPokemonKey: dto.offered.pokemonKey,
      // The snapshot carries the live mon plus the slot it sat in, so the seller sees exactly
      // what they are being offered and a later custody take has a box/index to aim at.
      offeredSnapshot: {
        ...verified.raw,
        sourceBox: dto.offered.box,
        sourceIndex: dto.offered.index,
      },
    });

    await this.notify.tradeReceived(
      listing.sellerUuid,
      listing.id,
      listing.title,
    );

    return this.toTradeEntity(trade, listing);
  }

  async listTradesForSeller(
    uuid: string,
  ): Promise<WigglypopTradeOfferEntity[]> {
    const trades = await this.tradingRepository.findTradesForSeller(uuid);
    const listings = await this.listingsRepository.findManyByIds(
      trades.map((t) => t.listingId),
    );
    const byId = new Map(listings.map((l) => [l.id, l]));

    return Promise.all(
      trades.map((t) => this.toTradeEntity(t, byId.get(t.listingId))),
    );
  }

  /**
   * Accepting a trade marks it agreed and takes the listing off the shelf.
   *
   * DEFERRED, HONESTLY: a two-sided swap needs BOTH mons taken and BOTH given, so it cannot be
   * executed automatically until /takepokemon exists — and unlike a sale there is no money leg
   * to escrow in the meantime, so there is nothing partial to do. The two players swap in-game
   * themselves, exactly as they do today. Nothing here calls givePokemon: doing so with no
   * matching take would hand the seller's mon to the proposer while the seller kept it.
   *
   * Two concurrent acceptTrade calls on different trade offers on the SAME listing will race —
   * the atomic transaction ensures only one succeeds. The loser sees "no longer available".
   */
  async acceptTrade(
    id: number,
    actorUuid?: string,
  ): Promise<WigglypopTradeOfferEntity> {
    const trade = await this.tradingRepository.findTrade(id);
    if (!trade) throw new NotFoundException(`Trade offer ${id} not found`);

    const listing = await this.loadListing(trade.listingId);
    if (actorUuid && actorUuid !== listing.sellerUuid) {
      throw new ForbiddenException('Only the seller can accept this trade');
    }
    if (trade.status !== 'pendiente') {
      throw new BadRequestException(`This trade is already ${trade.status}`);
    }
    if (listing.status !== 'activo') {
      throw new BadRequestException(
        `"${listing.title}" is no longer available (${listing.status})`,
      );
    }

    // Atomic claim: accept the trade AND mark the listing sold in one transaction.
    // If the listing was already claimed by another concurrent trade acceptance, this throws.
    const updated = await this.tradingRepository.acceptTradeAtomic(
      id,
      listing.id,
    );
    await this.notify.tradeAccepted(
      trade.proposerUuid,
      listing.id,
      listing.title,
    );
    return this.toTradeEntity(updated, listing);
  }

  async rejectTrade(
    id: number,
    actorUuid?: string,
  ): Promise<WigglypopTradeOfferEntity> {
    const trade = await this.tradingRepository.findTrade(id);
    if (!trade) throw new NotFoundException(`Trade offer ${id} not found`);

    const listing = await this.loadListing(trade.listingId);
    if (actorUuid && actorUuid !== listing.sellerUuid) {
      throw new ForbiddenException('Only the seller can reject this trade');
    }
    if (trade.status !== 'pendiente') {
      throw new BadRequestException(`This trade is already ${trade.status}`);
    }

    const updated = await this.tradingRepository.setTradeStatus(
      id,
      'rechazada',
    );
    await this.notify.tradeRejected(
      trade.proposerUuid,
      listing.id,
      listing.title,
    );
    return this.toTradeEntity(updated, listing);
  }

  private async toTradeEntity(
    trade: {
      id: number;
      listingId: number;
      proposerUuid: string;
      offeredPokemonKey: string;
      offeredSnapshot: unknown;
      status: string;
      createdAt: Date;
      respondedAt: Date | null;
    },
    listing?: ListingWithContents,
  ): Promise<WigglypopTradeOfferEntity> {
    return {
      id: trade.id,
      listingId: trade.listingId,
      proposer: {
        uuid: trade.proposerUuid,
        username: await this.name(trade.proposerUuid),
      },
      offeredPokemonKey: trade.offeredPokemonKey,
      offeredSnapshot: trade.offeredSnapshot,
      status: trade.status,
      createdAt: trade.createdAt,
      respondedAt: trade.respondedAt,
      listing: listing
        ? (await this.listingsService.toEntities([listing]))[0]
        : undefined,
    };
  }
}
