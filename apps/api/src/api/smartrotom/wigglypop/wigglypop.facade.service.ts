import { Injectable } from '@nestjs/common';
import { env } from '@/config/env';
import {
  ActorContext,
  actingUuidStrict,
  assertActsAsSelfStrict,
} from '@api/_utils/auth/actor';
import { WigglypopListingsService } from './services/wigglypop-listings.service';
import { WigglypopOrdersService } from './services/wigglypop-orders.service';
import { WigglypopTradingService } from './services/wigglypop-trading.service';
import { WigglypopCustodyService } from './services/wigglypop-custody.service';
import { WigglypopSavedSearchesService } from './services/wigglypop-saved-searches.service';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { WIGGLYPOP_CONFIG } from './_shared/wigglypop.config';
import {
  CounterOfferDto,
  CreateBidDto,
  CreateListingDto,
  CreateOfferDto,
  CreateOrderDto,
  CreateReviewDto,
  CreateSavedSearchDto,
  CreateTradeDto,
  DeleteSavedSearchDto,
  ListListingsQueryDto,
  OpenIncidentDto,
  PuestoQueryDto,
  ResolveIncidentDto,
  UpdateListingDto,
  UpdateSavedSearchDto,
  ValuateDto,
  WatchlistDto,
} from './dto/wigglypop.dto';
import {
  WigglypopBidEntity,
  WigglypopConfigEntity,
  WigglypopItemCatalogEntity,
  WigglypopListingEntity,
  WigglypopListingListEntity,
  WigglypopMyBidEntity,
  WigglypopOfferEntity,
  WigglypopOrderEntity,
  WigglypopPuestoEntity,
  WigglypopReviewEntity,
  WigglypopSavedSearchEntity,
  WigglypopSavedSearchListEntity,
  WigglypopSellerEntity,
  WigglypopTradeOfferEntity,
  WigglypopValuationEntity,
  WigglypopWatchlistEntity,
} from './entities/wigglypop.entity';

// The controller's single collaborator. Mirrors WingullFacadeService: the HTTP layer talks to
// one thing, and the four domain services below it stay free to call each other without the
// routes knowing which one owns what.
@Injectable()
export class WigglypopFacadeService {
  constructor(
    private readonly listings: WigglypopListingsService,
    private readonly orders: WigglypopOrdersService,
    private readonly trading: WigglypopTradingService,
    private readonly custody: WigglypopCustodyService,
    private readonly savedSearches: WigglypopSavedSearchesService,
  ) {}

  // ─── Config ─────────────────────────────────────────────────────────────────

  /** The public numbers the web shows (fee, «Buen precio», incident text bounds). */
  getConfig(): WigglypopConfigEntity {
    return {
      feeRate: WIGGLYPOP_CONFIG.FEE_RATE,
      goodPricePct: WIGGLYPOP_CONFIG.GOOD_PRICE_PCT,
      incidentTextMin: WIGGLYPOP_CONFIG.INCIDENT_TEXT_MIN,
      incidentTextMax: WIGGLYPOP_CONFIG.INCIDENT_TEXT_MAX,
      auctionMinHours: WIGGLYPOP_CONFIG.AUCTION_MIN_HOURS,
      auctionMaxDays: WIGGLYPOP_CONFIG.AUCTION_MAX_DAYS,
      offerTtlHours: WIGGLYPOP_CONFIG.OFFER_TTL_HOURS,
      savedSearchMax: WIGGLYPOP_CONFIG.SAVED_SEARCH_MAX,
      lotFormats: [...WIGGLYPOP_CONFIG.LOT_FORMATS],
      lotMax: WIGGLYPOP_CONFIG.LOT_MAX,
      custody: this.isAtomicCustody() ? 'auto' : 'mano',
      // «Lo busco» only promises alerts while the server actually sends them.
      alertsActive: env.WIGGLYPOP_SAVED_SEARCH_ALERTS === true,
    };
  }

  // ─── Listings ───────────────────────────────────────────────────────────────

  listListings(
    query: ListListingsQueryDto,
  ): Promise<WigglypopListingListEntity> {
    return this.listings.list(query);
  }

  getPuesto(
    uuid: string,
    query: PuestoQueryDto,
  ): Promise<WigglypopPuestoEntity> {
    return this.listings.puesto(uuid, query);
  }

  getListing(id: number): Promise<WigglypopListingEntity> {
    return this.listings.get(id);
  }

  createListing(
    dto: CreateListingDto,
    actor?: ActorContext,
  ): Promise<WigglypopListingEntity> {
    assertActsAsSelfStrict(dto.sellerUuid, actor);
    return this.listings.create(dto);
  }

  updateListing(
    id: number,
    dto: UpdateListingDto,
    actor?: ActorContext,
  ): Promise<WigglypopListingEntity> {
    return this.listings.update(id, {
      ...dto,
      actorUuid: actingUuidStrict(dto.actorUuid, actor),
    });
  }

  deleteListing(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<{ success: boolean }> {
    return this.listings.remove(id, actingUuidStrict(actorUuid, actor));
  }

  // ─── Market data ────────────────────────────────────────────────────────────

  listItemCatalog(): Promise<WigglypopItemCatalogEntity[]> {
    return this.listings.listCatalog();
  }

  priceHistory(dex: number): Promise<number[]> {
    return this.listings.priceHistory(dex);
  }

  valuate(dto: ValuateDto): Promise<WigglypopValuationEntity> {
    return this.listings.valuate(dto);
  }

  getSeller(uuid: string): Promise<WigglypopSellerEntity> {
    return this.listings.getSeller(uuid);
  }

  // ─── Watchlist ──────────────────────────────────────────────────────────────

  getWatchlist(uuid: string): Promise<WigglypopWatchlistEntity> {
    return this.listings.getWatchlist(uuid);
  }

  setWatching(
    dto: WatchlistDto,
    actor?: ActorContext,
  ): Promise<{ watching: boolean }> {
    assertActsAsSelfStrict(dto.userUuid, actor);
    return this.listings.setWatching(dto.userUuid, dto.listingId, dto.watching);
  }

  // ─── Saved searches («Lo busco») ────────────────────────────────────────────

  listSavedSearches(uuid: string): Promise<WigglypopSavedSearchListEntity> {
    return this.savedSearches.list(uuid);
  }

  createSavedSearch(
    dto: CreateSavedSearchDto,
    actor?: ActorContext,
  ): Promise<WigglypopSavedSearchEntity> {
    assertActsAsSelfStrict(dto.userUuid, actor);
    return this.savedSearches.create(dto.userUuid, dto);
  }

  updateSavedSearch(
    id: number,
    dto: UpdateSavedSearchDto,
    actor?: ActorContext,
  ): Promise<WigglypopSavedSearchEntity | null> {
    assertActsAsSelfStrict(dto.userUuid, actor);
    return this.savedSearches.update(dto.userUuid, id, dto);
  }

  deleteSavedSearch(
    id: number,
    dto: DeleteSavedSearchDto,
    actor?: ActorContext,
  ): Promise<boolean> {
    assertActsAsSelfStrict(dto.userUuid, actor);
    return this.savedSearches.remove(dto.userUuid, id);
  }

  // ─── Orders ─────────────────────────────────────────────────────────────────

  createOrder(
    dto: CreateOrderDto,
    actor?: ActorContext,
    idempotencyKey?: string,
  ): Promise<WigglypopOrderEntity> {
    assertActsAsSelfStrict(dto.buyerUuid, actor);
    return this.orders.create(dto, { idempotencyKey });
  }

  getUserOrders(uuid: string): Promise<WigglypopOrderEntity[]> {
    return this.orders.findByUser(uuid);
  }

  markTransferred(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopOrderEntity> {
    return this.orders.markTransferred(id, actingUuidStrict(actorUuid, actor));
  }

  confirmOrder(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopOrderEntity> {
    return this.orders.confirm(id, actingUuidStrict(actorUuid, actor));
  }

  cancelOrder(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopOrderEntity> {
    return this.orders.cancel(id, actingUuidStrict(actorUuid, actor));
  }

  /** One order for its buyer, a seller on it, or a WINGULL2_ADMIN; anyone else gets a 404. */
  getOrderForViewer(
    id: number,
    uuid: string,
    roles: string[] = [],
  ): Promise<WigglypopOrderEntity> {
    return this.orders.getForViewer(id, {
      uuid,
      isAdmin: roles.includes(USER_ROLES.WINGULL2_ADMIN),
    });
  }

  openIncident(
    id: number,
    dto: OpenIncidentDto,
    actor?: ActorContext,
  ): Promise<WigglypopOrderEntity> {
    assertActsAsSelfStrict(dto.actorUuid, actor);
    return this.orders.openIncident(id, dto.actorUuid, dto);
  }

  resolveIncident(
    id: number,
    adminUuid: string,
    dto: ResolveIncidentDto,
  ): Promise<WigglypopOrderEntity> {
    return this.orders.resolveIncident(id, adminUuid, dto);
  }

  createReview(
    dto: CreateReviewDto,
    actor?: ActorContext,
  ): Promise<WigglypopReviewEntity> {
    assertActsAsSelfStrict(dto.reviewerUuid, actor);
    return this.orders.createReview(dto);
  }

  // ─── Bids / offers / trades ─────────────────────────────────────────────────

  listBids(listingId: number): Promise<WigglypopBidEntity[]> {
    return this.trading.listBids(listingId);
  }

  createBid(
    dto: CreateBidDto,
    actor?: ActorContext,
  ): Promise<WigglypopBidEntity> {
    assertActsAsSelfStrict(dto.bidderUuid, actor);
    return this.trading.placeBid(dto);
  }

  createOffer(
    dto: CreateOfferDto,
    actor?: ActorContext,
  ): Promise<WigglypopOfferEntity> {
    assertActsAsSelfStrict(dto.buyerUuid, actor);
    return this.trading.createOffer(dto);
  }

  getSellerOffers(uuid: string): Promise<WigglypopOfferEntity[]> {
    return this.trading.listOffersForSeller(uuid);
  }

  /** Offers on both sides: the ones the player made and the ones on their listings. */
  getUserOffers(uuid: string): Promise<WigglypopOfferEntity[]> {
    return this.trading.listOffersForUser(uuid);
  }

  /** The auctions the player bid on, one row each. */
  getUserBids(uuid: string): Promise<WigglypopMyBidEntity[]> {
    return this.trading.listBidsForUser(uuid);
  }

  counterOffer(
    id: number,
    dto: CounterOfferDto,
    actor?: ActorContext,
  ): Promise<WigglypopOfferEntity> {
    return this.trading.counterOffer(
      id,
      dto.amount,
      actingUuidStrict(dto.actorUuid, actor),
    );
  }

  withdrawOffer(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopOfferEntity> {
    return this.trading.withdrawOffer(id, actingUuidStrict(actorUuid, actor));
  }

  acceptCounter(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopOrderEntity> {
    return this.trading.acceptCounter(id, actingUuidStrict(actorUuid, actor));
  }

  acceptOffer(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopOrderEntity> {
    return this.trading.acceptOffer(id, actingUuidStrict(actorUuid, actor));
  }

  rejectOffer(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopOfferEntity> {
    return this.trading.rejectOffer(id, actingUuidStrict(actorUuid, actor));
  }

  createTrade(
    dto: CreateTradeDto,
    actor?: ActorContext,
  ): Promise<WigglypopTradeOfferEntity> {
    assertActsAsSelfStrict(dto.proposerUuid, actor);
    return this.trading.createTrade(dto);
  }

  getSellerTrades(uuid: string): Promise<WigglypopTradeOfferEntity[]> {
    return this.trading.listTradesForSeller(uuid);
  }

  acceptTrade(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.trading.acceptTrade(id, actingUuidStrict(actorUuid, actor));
  }

  rejectTrade(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.trading.rejectTrade(id, actingUuidStrict(actorUuid, actor));
  }

  /** Trades on both sides: the ones the player proposed and the ones on their listings. */
  getUserTrades(uuid: string): Promise<WigglypopTradeOfferEntity[]> {
    return this.trading.listTradesForUser(uuid);
  }

  /** One trade for a party to it or a WINGULL2_ADMIN; anyone else gets a 404. */
  getTradeForViewer(
    id: number,
    uuid: string,
    roles: string[] = [],
  ): Promise<WigglypopTradeOfferEntity> {
    return this.trading.getTradeForViewer(id, {
      uuid,
      isAdmin: roles.includes(USER_ROLES.WINGULL2_ADMIN),
    });
  }

  cancelTrade(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.trading.cancelTrade(id, actingUuidStrict(actorUuid, actor));
  }

  markTradeDelivered(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.trading.markTradeDelivered(
      id,
      actingUuidStrict(actorUuid, actor),
    );
  }

  confirmTradeReceived(
    id: number,
    actorUuid?: string,
    actor?: ActorContext,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.trading.confirmTradeReceived(
      id,
      actingUuidStrict(actorUuid, actor),
    );
  }

  openTradeIncident(
    id: number,
    dto: OpenIncidentDto,
    actor?: ActorContext,
  ): Promise<WigglypopTradeOfferEntity> {
    assertActsAsSelfStrict(dto.actorUuid, actor);
    return this.trading.openTradeIncident(id, dto.actorUuid, dto);
  }

  resolveTradeIncident(
    id: number,
    adminUuid: string,
    dto: ResolveIncidentDto,
  ): Promise<WigglypopTradeOfferEntity> {
    return this.trading.resolveTradeIncident(id, adminUuid, dto);
  }

  /** Which custody path is live. The UI copy differs completely between the two. */
  isAtomicCustody(): boolean {
    return this.custody.isAtomic();
  }
}
