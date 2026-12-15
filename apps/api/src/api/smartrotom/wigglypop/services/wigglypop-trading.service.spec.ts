import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { WigglypopTradingService } from './wigglypop-trading.service';
import { WigglypopTradingRepository } from '../repositories/wigglypop-trading.repository';
import { WigglypopOrdersRepository } from '../repositories/wigglypop-orders.repository';
import { WigglypopListingsRepository } from '../repositories/wigglypop-listings.repository';
import { WigglypopListingsService } from './wigglypop-listings.service';
import { WigglypopOrdersService } from './wigglypop-orders.service';
import { WigglypopNotifyService } from './wigglypop-notify.service';
import { StarbankHouseAccountService } from '../../starbank/services/starbank-house-account.service';
import { ApiErrorCode } from '@/common/errors/user-error';

const SELLER = 'seller-uuid';
const BUYER = 'buyer-uuid';
const RIVAL = 'rival-uuid';

const makeListing = (overrides: Record<string, any> = {}): any => ({
  id: 10,
  code: 'LST-10',
  sellerUuid: SELLER,
  title: 'Shiny Garchomp',
  format: 'auction',
  status: 'activo',
  price: 5000,
  currentBid: 5000,
  bids: 0,
  minIncrement: 100,
  endsAt: new Date(Date.now() + 3_600_000),
  ...overrides,
});

const makeOffer = (overrides: Record<string, any> = {}): any => ({
  id: 7,
  listingId: 10,
  buyerUuid: BUYER,
  amount: 4000,
  qty: 1,
  status: 'pendiente',
  createdAt: new Date(),
  respondedAt: null,
  expiresAt: new Date(Date.now() + 3_600_000),
  counterAmount: null,
  counteredAt: null,
  ...overrides,
});

const makeTrade = (overrides: Record<string, any> = {}): any => ({
  id: 5,
  listingId: 10,
  proposerUuid: BUYER,
  offeredPokemonKey: 'key-1',
  offeredSnapshot: null,
  status: 'aceptada',
  createdAt: new Date(),
  respondedAt: new Date(),
  proposerDeliveredAt: null,
  ownerDeliveredAt: null,
  proposerConfirmedAt: null,
  ownerConfirmedAt: null,
  completedAt: null,
  incidentReason: null,
  incidentText: null,
  incidentOpenedBy: null,
  incidentOpenedAt: null,
  incidentResolution: null,
  incidentResolvedBy: null,
  incidentResolvedAt: null,
  ...overrides,
});

const codeOf = (error: any) => error.getResponse().code;

describe('WigglypopTradingService', () => {
  let service: WigglypopTradingService;

  const tradingRepository = {
    findOtherBidders: jest.fn(),
    placeBidAtomic: jest.fn(),
    findOffer: jest.fn(),
    findPendingOffer: jest.fn(),
    createOffer: jest.fn(),
    expireIfDue: jest.fn(),
    setOfferStatusIf: jest.fn(),
    counterOffer: jest.fn(),
    rejectOtherPendingOffers: jest.fn(),
    listOffersForUser: jest.fn(),
    findTrade: jest.fn(),
    createTrade: jest.fn(),
    acceptTradeAtomic: jest.fn(),
    markDeliveredIf: jest.fn(),
    confirmReceivedAtomic: jest.fn(),
    cancelTradeAtomic: jest.fn(),
    openTradeIncident: jest.fn(),
    resolveTradeIncident: jest.fn(),
    setTradeStatus: jest.fn(),
    listTradesForUser: jest.fn(),
  };
  const ordersRepository = { findRotomAdminUuids: jest.fn() };
  const listingsRepository = {
    findById: jest.fn(),
    findManyByIds: jest.fn(),
    findSellerUsername: jest.fn(),
    update: jest.fn(),
    findCustodyLock: jest.fn(),
  };
  const listingsService = { toEntities: jest.fn(), verifyMonInPc: jest.fn() };
  const ordersService = { create: jest.fn() };
  const notify = {
    outbid: jest.fn(),
    offerReceived: jest.fn(),
    offerAccepted: jest.fn(),
    offerRejected: jest.fn(),
    offerCountered: jest.fn(),
    tradeReceived: jest.fn(),
    tradeAccepted: jest.fn(),
    tradeRejected: jest.fn(),
    tradeDelivered: jest.fn(),
    tradeCompleted: jest.fn(),
    tradeCancelled: jest.fn(),
    tradeIncidentOpened: jest.fn(),
    tradeIncidentResolved: jest.fn(),
  };
  const houseAccounts = { playerMainBalance: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    listingsRepository.findById.mockResolvedValue(makeListing());
    listingsRepository.findSellerUsername.mockResolvedValue('name');
    listingsRepository.findManyByIds.mockResolvedValue([]);
    listingsService.toEntities.mockResolvedValue([{}]);
    houseAccounts.playerMainBalance.mockResolvedValue(100_000);
    tradingRepository.findOtherBidders.mockResolvedValue([]);
    tradingRepository.rejectOtherPendingOffers.mockResolvedValue([]);
    tradingRepository.setOfferStatusIf.mockResolvedValue(true);
    // expireIfDue returns the offer untouched unless a test says otherwise.
    tradingRepository.expireIfDue.mockImplementation(async (o: any) => o);
    ordersService.create.mockResolvedValue({ id: 99 });
    ordersRepository.findRotomAdminUuids.mockResolvedValue(['admin-uuid']);
    listingsRepository.findCustodyLock.mockResolvedValue(null);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WigglypopTradingService,
        { provide: Logger, useValue: { log: jest.fn(), error: jest.fn() } },
        { provide: WigglypopTradingRepository, useValue: tradingRepository },
        { provide: WigglypopListingsRepository, useValue: listingsRepository },
        { provide: WigglypopOrdersRepository, useValue: ordersRepository },
        { provide: WigglypopListingsService, useValue: listingsService },
        { provide: WigglypopOrdersService, useValue: ordersService },
        { provide: WigglypopNotifyService, useValue: notify },
        { provide: StarbankHouseAccountService, useValue: houseAccounts },
      ],
    }).compile();

    service = module.get(WigglypopTradingService);
  });

  describe('placeBid', () => {
    const dto = { listingId: 10, bidderUuid: BUYER, amount: 5200 };

    it('writes the bid through the atomic path and notifies the other bidders', async () => {
      tradingRepository.findOtherBidders.mockResolvedValue([RIVAL]);
      tradingRepository.placeBidAtomic.mockResolvedValue({
        ok: true,
        bid: {
          id: 1,
          listingId: 10,
          bidderUuid: BUYER,
          amount: 5200,
          createdAt: new Date(),
        },
      });

      const bid = await service.placeBid(dto);

      expect(tradingRepository.placeBidAtomic).toHaveBeenCalledWith(
        10,
        BUYER,
        5200,
      );
      expect(bid.amount).toBe(5200);
      expect(notify.outbid).toHaveBeenCalledWith(
        RIVAL,
        10,
        'Shiny Garchomp',
        5200,
      );
    });

    it('refuses a bid above the balance before anything is written (no hold)', async () => {
      houseAccounts.playerMainBalance.mockResolvedValue(5199);

      const error: any = await service.placeBid(dto).catch((e) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect(codeOf(error)).toBe(ApiErrorCode.WP_INSUFFICIENT_FUNDS);
      expect(tradingRepository.placeBidAtomic).not.toHaveBeenCalled();
    });

    it('race loser: the second atomic bid gets WP_BID_TOO_LOW with the new minimum', async () => {
      tradingRepository.placeBidAtomic.mockResolvedValue({
        ok: false,
        reason: 'too_low',
        minimum: 5300,
      });

      const error: any = await service.placeBid(dto).catch((e) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect(codeOf(error)).toBe(ApiErrorCode.WP_BID_TOO_LOW);
      expect(error.getResponse().userMessage).toContain('5300');
      expect(notify.outbid).not.toHaveBeenCalled();
    });

    it('refuses the seller bidding on their own auction', async () => {
      tradingRepository.placeBidAtomic.mockResolvedValue({
        ok: false,
        reason: 'own',
        minimum: 5000,
      });

      const error: any = await service
        .placeBid({ ...dto, bidderUuid: SELLER })
        .catch((e) => e);

      expect(error).toBeInstanceOf(ForbiddenException);
      expect(codeOf(error)).toBe(ApiErrorCode.WP_OWN_LISTING);
    });

    it('refuses a bid after the auction ended', async () => {
      tradingRepository.placeBidAtomic.mockResolvedValue({
        ok: false,
        reason: 'ended',
        minimum: 0,
      });

      const error: any = await service.placeBid(dto).catch((e) => e);

      expect(codeOf(error)).toBe(ApiErrorCode.WP_AUCTION_ENDED);
    });

    it('rejects a listing that is not an auction', async () => {
      listingsRepository.findById.mockResolvedValue(
        makeListing({ format: 'fixed' }),
      );

      await expect(service.placeBid(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(tradingRepository.placeBidAtomic).not.toHaveBeenCalled();
    });
  });

  describe('createOffer', () => {
    const dto = { listingId: 10, buyerUuid: BUYER, amount: 4000 };

    beforeEach(() => {
      listingsRepository.findById.mockResolvedValue(
        makeListing({ format: 'offer' }),
      );
      tradingRepository.createOffer.mockImplementation(async (d: any) =>
        makeOffer({ ...d }),
      );
    });

    it('creates the offer with a 48 h expiry and tells the seller', async () => {
      tradingRepository.findPendingOffer.mockResolvedValue(null);

      await service.createOffer(dto);

      const arg = tradingRepository.createOffer.mock.calls[0][0];
      const hours = (arg.expiresAt.getTime() - Date.now()) / 3_600_000;
      expect(hours).toBeGreaterThan(47.9);
      expect(hours).toBeLessThanOrEqual(48);
      expect(notify.offerReceived).toHaveBeenCalledWith(
        SELLER,
        7,
        'Shiny Garchomp',
        4000,
      );
    });

    it('allows one open offer per buyer and listing (409)', async () => {
      tradingRepository.findPendingOffer.mockResolvedValue(makeOffer());

      await expect(service.createOffer(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(tradingRepository.createOffer).not.toHaveBeenCalled();
    });

    it('lets the buyer offer again once the previous one lapsed', async () => {
      tradingRepository.findPendingOffer.mockResolvedValue(makeOffer());
      tradingRepository.expireIfDue.mockResolvedValue(
        makeOffer({ status: 'caducada' }),
      );

      await service.createOffer(dto);

      expect(tradingRepository.createOffer).toHaveBeenCalled();
    });
  });

  describe('expiry on read', () => {
    it('lists offers through expireIfDue so a lapsed one is returned as caducada', async () => {
      const pending = makeOffer();
      tradingRepository.listOffersForUser.mockResolvedValue([pending]);
      tradingRepository.expireIfDue.mockResolvedValue({
        ...pending,
        status: 'caducada',
      });

      const offers = await service.listOffersForUser(BUYER);

      expect(tradingRepository.expireIfDue).toHaveBeenCalledWith(pending, 48);
      expect(offers[0].status).toBe('caducada');
    });

    it('accepting an expired offer is WP_OFFER_EXPIRED and creates no order', async () => {
      tradingRepository.findOffer.mockResolvedValue(makeOffer());
      tradingRepository.expireIfDue.mockResolvedValue(
        makeOffer({ status: 'caducada' }),
      );

      const error: any = await service.acceptOffer(7, SELLER).catch((e) => e);

      expect(codeOf(error)).toBe(ApiErrorCode.WP_OFFER_EXPIRED);
      expect(ordersService.create).not.toHaveBeenCalled();
    });

    it('accepting an expired counter is WP_OFFER_EXPIRED', async () => {
      tradingRepository.findOffer.mockResolvedValue(
        makeOffer({ status: 'contraoferta' }),
      );
      tradingRepository.expireIfDue.mockResolvedValue(
        makeOffer({ status: 'caducada' }),
      );

      const error: any = await service.acceptCounter(7, BUYER).catch((e) => e);

      expect(codeOf(error)).toBe(ApiErrorCode.WP_OFFER_EXPIRED);
    });
  });

  describe('counter, withdraw, accept-counter', () => {
    it('the seller counters a pending offer and the buyer is told', async () => {
      tradingRepository.findOffer.mockResolvedValue(makeOffer());
      tradingRepository.counterOffer.mockResolvedValue(true);

      await service.counterOffer(7, 4500, SELLER);

      expect(tradingRepository.counterOffer).toHaveBeenCalledWith(
        7,
        4500,
        expect.any(Date),
      );
      expect(notify.offerCountered).toHaveBeenCalledWith(
        BUYER,
        7,
        'Shiny Garchomp',
        4500,
      );
    });

    it('the buyer cannot counter their own offer', async () => {
      tradingRepository.findOffer.mockResolvedValue(makeOffer());

      await expect(service.counterOffer(7, 4500, BUYER)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(tradingRepository.counterOffer).not.toHaveBeenCalled();
    });

    it('a lost race on the counter is a 409, not a silent success', async () => {
      tradingRepository.findOffer.mockResolvedValue(makeOffer());
      tradingRepository.counterOffer.mockResolvedValue(false);

      await expect(
        service.counterOffer(7, 4500, SELLER),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(notify.offerCountered).not.toHaveBeenCalled();
    });

    it('only the author withdraws; the seller is refused', async () => {
      tradingRepository.findOffer.mockResolvedValue(makeOffer());

      await expect(service.withdrawOffer(7, SELLER)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await service.withdrawOffer(7, BUYER);
      expect(tradingRepository.setOfferStatusIf).toHaveBeenCalledWith(
        7,
        ['pendiente', 'contraoferta'],
        'retirada',
      );
    });

    it('the buyer accepts the counter: an order at the COUNTER price, others rejected', async () => {
      tradingRepository.findOffer.mockResolvedValue(
        makeOffer({ status: 'contraoferta', counterAmount: 4500 }),
      );
      listingsRepository.findById.mockResolvedValue(
        makeListing({ format: 'offer' }),
      );
      tradingRepository.rejectOtherPendingOffers.mockResolvedValue([
        makeOffer({ id: 8, buyerUuid: RIVAL }),
      ]);

      const order = await service.acceptCounter(7, BUYER);

      expect(listingsRepository.update).toHaveBeenCalledWith(10, {
        price: 4500,
      });
      expect(ordersService.create).toHaveBeenCalledWith({
        buyerUuid: BUYER,
        lines: [{ listingId: 10, qty: 1 }],
      });
      expect(order.id).toBe(99);
      expect(tradingRepository.setOfferStatusIf).toHaveBeenCalledWith(
        7,
        ['pendiente', 'contraoferta'],
        'aceptada',
      );
      expect(notify.offerRejected).toHaveBeenCalledWith(
        RIVAL,
        8,
        'Shiny Garchomp',
      );
    });

    it("the seller cannot accept the counter on the buyer's behalf", async () => {
      tradingRepository.findOffer.mockResolvedValue(
        makeOffer({ status: 'contraoferta', counterAmount: 4500 }),
      );

      await expect(service.acceptCounter(7, SELLER)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(ordersService.create).not.toHaveBeenCalled();
    });

    it('puts the asking price back when the order is refused', async () => {
      tradingRepository.findOffer.mockResolvedValue(
        makeOffer({ status: 'contraoferta', counterAmount: 4500 }),
      );
      listingsRepository.findById.mockResolvedValue(
        makeListing({ format: 'offer', price: 6000 }),
      );
      ordersService.create.mockRejectedValue(new Error('refused'));

      await expect(service.acceptCounter(7, BUYER)).rejects.toThrow('refused');

      expect(listingsRepository.update).toHaveBeenLastCalledWith(10, {
        price: 6000,
      });
    });
  });

  describe('trades', () => {
    const tradeListing = () =>
      makeListing({ format: 'trade', status: 'reservado' });

    it('refuses a proposal whose Pokémon is already locked', async () => {
      listingsRepository.findById.mockResolvedValue(
        makeListing({ format: 'trade' }),
      );
      listingsService.verifyMonInPc.mockResolvedValue({ raw: {} });
      listingsRepository.findCustodyLock.mockResolvedValue(3);

      const err = await service
        .createTrade({
          listingId: 10,
          proposerUuid: BUYER,
          offered: { pokemonKey: 'key-1', box: 0, index: 0 },
        } as any)
        .catch((e) => e);

      expect(codeOf(err)).toBe(ApiErrorCode.WP_ALREADY_LISTED);
      expect(tradingRepository.createTrade).not.toHaveBeenCalled();
    });

    it('accept locks both sides, tells the proposer and rejects the rest', async () => {
      tradingRepository.findTrade.mockResolvedValue(
        makeTrade({ status: 'pendiente' }),
      );
      listingsRepository.findById.mockResolvedValue(
        makeListing({ format: 'trade' }),
      );
      tradingRepository.acceptTradeAtomic.mockResolvedValue({
        trade: makeTrade(),
        rejected: [makeTrade({ id: 6, proposerUuid: RIVAL })],
      });

      await service.acceptTrade(5, SELLER);

      expect(tradingRepository.acceptTradeAtomic).toHaveBeenCalledWith(5, 10);
      expect(notify.tradeAccepted).toHaveBeenCalledWith(
        BUYER,
        5,
        'Shiny Garchomp',
      );
      expect(notify.tradeRejected).toHaveBeenCalledWith(
        RIVAL,
        6,
        'Shiny Garchomp',
      );
    });

    it('marks delivered per side and tells the other player', async () => {
      tradingRepository.findTrade.mockResolvedValue(makeTrade());
      listingsRepository.findById.mockResolvedValue(tradeListing());
      tradingRepository.markDeliveredIf.mockResolvedValue(1);

      await service.markTradeDelivered(5, SELLER);
      expect(tradingRepository.markDeliveredIf).toHaveBeenCalledWith(
        5,
        'owner',
      );
      expect(notify.tradeDelivered).toHaveBeenCalledWith(
        BUYER,
        5,
        'Shiny Garchomp',
      );

      await service.markTradeDelivered(5, BUYER);
      expect(tradingRepository.markDeliveredIf).toHaveBeenLastCalledWith(
        5,
        'proposer',
      );
    });

    it('refuses a third player and a repeated delivery', async () => {
      tradingRepository.findTrade.mockResolvedValue(makeTrade());
      listingsRepository.findById.mockResolvedValue(tradeListing());

      await expect(service.markTradeDelivered(5, RIVAL)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      tradingRepository.markDeliveredIf.mockResolvedValue(0);
      const err = await service.markTradeDelivered(5, BUYER).catch((e) => e);
      expect(codeOf(err)).toBe(ApiErrorCode.WP_TRADE_STATE_LOCKED);
    });

    it('the first confirmation waits, the second completes and tells the other', async () => {
      tradingRepository.findTrade.mockResolvedValue(makeTrade());
      listingsRepository.findById.mockResolvedValue(tradeListing());

      tradingRepository.confirmReceivedAtomic.mockResolvedValueOnce({
        trade: makeTrade({ proposerConfirmedAt: new Date() }),
        completed: false,
      });
      await service.confirmTradeReceived(5, BUYER);
      expect(notify.tradeCompleted).not.toHaveBeenCalled();

      tradingRepository.confirmReceivedAtomic.mockResolvedValueOnce({
        trade: makeTrade({ status: 'completada' }),
        completed: true,
      });
      await service.confirmTradeReceived(5, SELLER);
      expect(tradingRepository.confirmReceivedAtomic).toHaveBeenLastCalledWith(
        5,
        'owner',
      );
      expect(notify.tradeCompleted).toHaveBeenCalledWith(
        BUYER,
        5,
        'Shiny Garchomp',
      );
    });

    it('confirm without the other side having delivered is refused', async () => {
      tradingRepository.findTrade.mockResolvedValue(makeTrade());
      listingsRepository.findById.mockResolvedValue(tradeListing());
      tradingRepository.confirmReceivedAtomic.mockResolvedValue(null);

      const err = await service.confirmTradeReceived(5, BUYER).catch((e) => e);
      expect(codeOf(err)).toBe(ApiErrorCode.WP_TRADE_STATE_LOCKED);
    });

    it('cancel is refused after any delivery, allowed before', async () => {
      listingsRepository.findById.mockResolvedValue(tradeListing());

      tradingRepository.findTrade.mockResolvedValue(
        makeTrade({ ownerDeliveredAt: new Date() }),
      );
      const err = await service.cancelTrade(5, BUYER).catch((e) => e);
      expect(codeOf(err)).toBe(ApiErrorCode.WP_TRADE_STATE_LOCKED);
      expect(tradingRepository.cancelTradeAtomic).not.toHaveBeenCalled();

      const clean = makeTrade();
      tradingRepository.findTrade.mockResolvedValue(clean);
      tradingRepository.cancelTradeAtomic.mockResolvedValue(
        makeTrade({ status: 'cancelada' }),
      );
      await service.cancelTrade(5, SELLER);
      expect(tradingRepository.cancelTradeAtomic).toHaveBeenCalledWith(clean);
      expect(notify.tradeCancelled).toHaveBeenCalledWith(
        BUYER,
        5,
        'Shiny Garchomp',
      );
    });

    it('the owner cannot cancel a pending proposal (that is reject)', async () => {
      tradingRepository.findTrade.mockResolvedValue(
        makeTrade({ status: 'pendiente' }),
      );
      listingsRepository.findById.mockResolvedValue(
        makeListing({ format: 'trade' }),
      );

      const err = await service.cancelTrade(5, SELLER).catch((e) => e);
      expect(codeOf(err)).toBe(ApiErrorCode.WP_TRADE_STATE_LOCKED);
    });

    it('a legacy accepted trade (listing already sold) completes without a listing change', async () => {
      listingsRepository.findById.mockResolvedValue(
        makeListing({ format: 'trade', status: 'vendido' }),
      );
      tradingRepository.findTrade.mockResolvedValue(makeTrade());
      tradingRepository.confirmReceivedAtomic.mockResolvedValue({
        trade: makeTrade({ status: 'completada' }),
        completed: true,
      });

      await service.confirmTradeReceived(5, BUYER);
      expect(listingsRepository.update).not.toHaveBeenCalled();

      // ...but it cannot be cancelled: there is no lock or listing to put back.
      const err = await service.cancelTrade(5, BUYER).catch((e) => e);
      expect(codeOf(err)).toBe(ApiErrorCode.WP_TRADE_STATE_LOCKED);
    });

    it('an incident opens once, tells the other side and the admins', async () => {
      tradingRepository.findTrade.mockResolvedValue(
        makeTrade({ proposerDeliveredAt: new Date() }),
      );
      listingsRepository.findById.mockResolvedValue(tradeListing());
      tradingRepository.openTradeIncident.mockResolvedValueOnce(1);

      await service.openTradeIncident(5, SELLER, {
        reason: 'no_recibido',
        text: 'No me ha llegado nada de nada.',
        actorUuid: SELLER,
      } as any);
      expect(notify.tradeIncidentOpened).toHaveBeenCalledWith(
        5,
        'Shiny Garchomp',
        SELLER,
        BUYER,
        ['admin-uuid'],
      );

      tradingRepository.openTradeIncident.mockResolvedValueOnce(0);
      const err = await service
        .openTradeIncident(5, SELLER, {
          reason: 'otro',
          text: 'Otra vez la misma historia.',
          actorUuid: SELLER,
        } as any)
        .catch((e) => e);
      expect(codeOf(err)).toBe(ApiErrorCode.WP_TRADE_STATE_LOCKED);
    });

    it('resolve closes or cancels a trade in revision, and refuses one without an incident', async () => {
      listingsRepository.findById.mockResolvedValue(tradeListing());
      const inRevision = makeTrade({
        status: 'revision',
        incidentOpenedAt: new Date(),
      });
      tradingRepository.findTrade.mockResolvedValue(inRevision);
      tradingRepository.resolveTradeIncident.mockResolvedValue(
        makeTrade({ status: 'completada' }),
      );

      await service.resolveTradeIncident(5, 'admin-uuid', {
        resolution: 'liberar',
      });
      expect(tradingRepository.resolveTradeIncident).toHaveBeenCalledWith(
        inRevision,
        'admin-uuid',
        'liberar',
      );
      expect(notify.tradeIncidentResolved).toHaveBeenCalledWith(
        5,
        'Shiny Garchomp',
        [BUYER, SELLER],
        'liberar',
      );

      tradingRepository.findTrade.mockResolvedValue(makeTrade());
      const err = await service
        .resolveTradeIncident(5, 'admin-uuid', { resolution: 'devolver' })
        .catch((e) => e);
      expect(codeOf(err)).toBe(ApiErrorCode.WP_TRADE_STATE_LOCKED);
    });
  });
});
