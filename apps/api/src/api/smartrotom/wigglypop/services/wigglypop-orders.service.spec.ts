import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { WigglypopOrdersService } from './wigglypop-orders.service';
import {
  WigglypopOrdersRepository,
  OrderWithLines,
} from '../repositories/wigglypop-orders.repository';
import {
  WigglypopListingsRepository,
  ListingWithContents,
} from '../repositories/wigglypop-listings.repository';
import { WigglypopTradingRepository } from '../repositories/wigglypop-trading.repository';
import { WigglypopListingsService } from './wigglypop-listings.service';
import { WigglypopCustodyService } from './wigglypop-custody.service';
import { WigglypopNotifyService } from './wigglypop-notify.service';
import { OutboxRepository } from '@api/outbox/repositories/outbox.repository';
import { StarbankHouseAccountService } from '../../starbank/services/starbank-house-account.service';
import { CreateOrderDto } from '../dto/wigglypop.dto';

describe('WigglypopOrdersService', () => {
  let service: WigglypopOrdersService;
  let ordersRepository: jest.Mocked<WigglypopOrdersRepository>;
  let listingsRepository: jest.Mocked<WigglypopListingsRepository>;
  let tradingRepository: jest.Mocked<WigglypopTradingRepository>;
  let listingsService: jest.Mocked<WigglypopListingsService>;
  let custody: jest.Mocked<WigglypopCustodyService>;
  let notify: jest.Mocked<WigglypopNotifyService>;
  let outbox: jest.Mocked<OutboxRepository>;
  let houseAccounts: { playerMainBalance: jest.Mock };

  const mockListing = (id: number): ListingWithContents => ({
    id,
    code: `LIST-${id}`,
    sellerUuid: 'seller-uuid',
    kind: 'pokemon',
    format: 'fixed',
    title: `Listing ${id}`,
    note: null,
    status: 'activo',
    price: 1000,
    value: 1000,
    escrow: true,
    views: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    soldAt: null,
    soldFor: null,
    soldOrderId: null,
    startsAt: null,
    endsAt: null,
    currentBid: 0,
    bids: 0,
    minIncrement: 50,
    buyNow: null,
    wants: null,
    tradePlus: false,
    mons: [],
    items: [],
    watchers: 0,
    offers: 0,
  });

  const mockOrder = (id: number): OrderWithLines => ({
    id,
    code: `ORD-${id}`,
    buyerUuid: 'buyer-uuid',
    subtotal: 1000,
    fee: 25,
    total: 1025,
    status: 'escrow',
    escrowTxId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    idempotencyKey: null,
    incidentReason: null,
    incidentText: null,
    incidentOpenedBy: null,
    incidentOpenedAt: null,
    incidentResolution: null,
    incidentResolvedBy: null,
    incidentResolvedAt: null,
    lines: [
      {
        id: 1,
        orderId: id,
        listingId: 1,
        sellerUuid: 'seller-uuid',
        kind: 'pokemon',
        qty: 1,
        unitPrice: 1000,
        lineTotal: 1000,
        deliveryStatus: 'pendiente',
        settleTxId: null,
        takenPayload: null,
        confirmedAt: null,
      },
    ],
  });

  beforeEach(async () => {
    ordersRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByBuyer: jest.fn(),
      findBySeller: jest.fn(),
      setStatus: jest.fn(),
      setEscrowTx: jest.fn(),
      setAllLinesDelivery: jest.fn(),
      setLineDelivery: jest.fn(),
      findByIdempotency: jest.fn().mockResolvedValue(null),
    } as any;

    listingsRepository = {
      findManyByIds: jest.fn(),
      findById: jest.fn(),
      findSellerUsername: jest.fn(),
      transition: jest.fn(),
    } as any;

    tradingRepository = {
      findExistingReview: jest.fn(),
      createReview: jest.fn(),
      findReviewedSellersByOrders: jest.fn().mockResolvedValue([]),
    } as any;

    listingsService = {
      toEntities: jest.fn(),
      verifyStillInPc: jest.fn().mockResolvedValue(undefined),
    } as any;

    custody = {
      settleNewOrder: jest.fn(),
      confirmOrder: jest.fn(),
      cancelOrder: jest.fn(),
      markTransferred: jest.fn(),
      openIncident: jest.fn(),
      resolveIncident: jest.fn(),
      isAtomic: jest.fn().mockReturnValue(false),
    } as any;

    notify = {
      sale: jest.fn(),
      orderConfirmed: jest.fn(),
      orderCancelled: jest.fn(),
      orderTransferred: jest.fn(),
    } as any;

    outbox = {
      enqueue: jest.fn().mockResolvedValue(1),
    } as any;

    // Plenty for the 1025 every order here costs; a test lowers it to refuse.
    houseAccounts = { playerMainBalance: jest.fn().mockResolvedValue(50_000) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WigglypopOrdersService,
        { provide: Logger, useValue: { log: jest.fn(), error: jest.fn() } },
        { provide: WigglypopOrdersRepository, useValue: ordersRepository },
        {
          provide: WigglypopListingsRepository,
          useValue: listingsRepository,
        },
        { provide: WigglypopTradingRepository, useValue: tradingRepository },
        { provide: WigglypopListingsService, useValue: listingsService },
        { provide: WigglypopCustodyService, useValue: custody },
        { provide: WigglypopNotifyService, useValue: notify },
        { provide: OutboxRepository, useValue: outbox },
        { provide: StarbankHouseAccountService, useValue: houseAccounts },
      ],
    }).compile();

    service = module.get<WigglypopOrdersService>(WigglypopOrdersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create()', () => {
    const createOrderDto: CreateOrderDto = {
      buyerUuid: 'buyer-uuid',
      lines: [{ listingId: 1, qty: 1 }],
    };

    it('should create an order with no idempotency key', async () => {
      const order = mockOrder(1);
      ordersRepository.create.mockResolvedValue(order);
      listingsRepository.findManyByIds.mockResolvedValue([mockListing(1)]);
      listingsService.toEntities.mockResolvedValue([]);
      listingsRepository.findSellerUsername.mockResolvedValue('seller-name');
      ordersRepository.findById.mockResolvedValue(order);
      // settleNewOrder is the synchronous escrow charge; create() returns what
      // it produces, so it must hand back a fully-shaped order.
      custody.settleNewOrder.mockResolvedValue(order as never);

      await service.create(createOrderDto);

      expect(ordersRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          buyerUuid: 'buyer-uuid',
          idempotencyKey: undefined,
        }),
        expect.any(Array),
        expect.any(Array),
      );
      expect(custody.settleNewOrder).toHaveBeenCalled();
    });

    it('should accept idempotency key and pass to repository', async () => {
      const order = mockOrder(1);
      order.idempotencyKey = 'order:buyer-uuid:12345';
      ordersRepository.create.mockResolvedValue(order);
      listingsRepository.findManyByIds.mockResolvedValue([mockListing(1)]);
      listingsService.toEntities.mockResolvedValue([]);
      listingsRepository.findSellerUsername.mockResolvedValue('seller-name');
      ordersRepository.findById.mockResolvedValue(order);
      // settleNewOrder is the synchronous escrow charge; create() returns what
      // it produces, so it must hand back a fully-shaped order.
      custody.settleNewOrder.mockResolvedValue(order as never);

      const idempotencyKey = 'order:buyer-uuid:12345';
      await service.create(createOrderDto, { idempotencyKey });

      expect(ordersRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          buyerUuid: 'buyer-uuid',
          idempotencyKey,
        }),
        expect.any(Array),
        expect.any(Array),
      );
      // Outbox should use dedupeKey scoped to the order
      expect(custody.settleNewOrder).toHaveBeenCalled();
    });

    describe('idempotent replay (D29)', () => {
      it('answers a replay with the original order BEFORE any check, writing nothing', async () => {
        const order = mockOrder(1);
        order.idempotencyKey = 'order:replay-key';
        ordersRepository.findByIdempotency.mockResolvedValue(order);
        listingsService.toEntities.mockResolvedValue([]);
        listingsRepository.findSellerUsername.mockResolvedValue('seller-name');
        listingsRepository.findManyByIds.mockResolvedValue([]);

        const result = await service.create(createOrderDto, {
          idempotencyKey: 'order:replay-key',
        });

        expect(ordersRepository.findByIdempotency).toHaveBeenCalledWith(
          'buyer-uuid',
          'order:replay-key',
        );
        expect(result.id).toBe(1);
        // The listing is reserved and the balance spent by now: none of the new checks may run.
        expect(listingsService.verifyStillInPc).not.toHaveBeenCalled();
        expect(houseAccounts.playerMainBalance).not.toHaveBeenCalled();
        expect(ordersRepository.create).not.toHaveBeenCalled();
        expect(custody.settleNewOrder).not.toHaveBeenCalled();
      });

      it('looks the key up by buyer, so another buyer never gets this order', async () => {
        ordersRepository.findByIdempotency.mockResolvedValue(null);
        ordersRepository.create.mockResolvedValue(mockOrder(1));
        listingsRepository.findManyByIds.mockResolvedValue([mockListing(1)]);
        listingsService.toEntities.mockResolvedValue([]);
        listingsRepository.findSellerUsername.mockResolvedValue('seller-name');
        custody.settleNewOrder.mockResolvedValue(mockOrder(1) as never);

        await service.create(createOrderDto, { idempotencyKey: 'k' });

        expect(ordersRepository.findByIdempotency).toHaveBeenCalledWith(
          createOrderDto.buyerUuid,
          'k',
        );
        expect(ordersRepository.create).toHaveBeenCalledTimes(1);
      });
    });

    describe('refusals write nothing (RF-14)', () => {
      const expectNothingWritten = () => {
        expect(ordersRepository.create).not.toHaveBeenCalled();
        expect(custody.settleNewOrder).not.toHaveBeenCalled();
      };

      it("refuses the buyer's own listing: WP_OWN_LISTING", async () => {
        listingsRepository.findManyByIds.mockResolvedValue([
          { ...mockListing(1), sellerUuid: 'buyer-uuid' },
        ]);

        const err: any = await service.create(createOrderDto).catch((e) => e);

        expect(err).toBeInstanceOf(ForbiddenException);
        expect(err.getResponse().code).toBe('WP_OWN_LISTING');
        expectNothingWritten();
      });

      it('refuses a listing that is no longer activo: WP_LISTING_UNAVAILABLE', async () => {
        listingsRepository.findManyByIds.mockResolvedValue([
          { ...mockListing(1), status: 'reservado' },
        ]);

        const err: any = await service.create(createOrderDto).catch((e) => e);

        expect(err).toBeInstanceOf(ConflictException);
        expect(err.getResponse().code).toBe('WP_LISTING_UNAVAILABLE');
        expectNothingWritten();
      });

      it('refuses a total above the balance: WP_INSUFFICIENT_FUNDS, before any write', async () => {
        listingsRepository.findManyByIds.mockResolvedValue([mockListing(1)]);
        houseAccounts.playerMainBalance.mockResolvedValue(1024); // total is 1025

        const err: any = await service.create(createOrderDto).catch((e) => e);

        expect(err).toBeInstanceOf(BadRequestException);
        expect(err.getResponse().code).toBe('WP_INSUFFICIENT_FUNDS');
        expect(houseAccounts.playerMainBalance).toHaveBeenCalledWith(
          'buyer-uuid',
        );
        expectNothingWritten();
      });

      it('accepts a balance that is exactly the total', async () => {
        listingsRepository.findManyByIds.mockResolvedValue([mockListing(1)]);
        houseAccounts.playerMainBalance.mockResolvedValue(1025);
        ordersRepository.create.mockResolvedValue(mockOrder(1));
        listingsService.toEntities.mockResolvedValue([]);
        listingsRepository.findSellerUsername.mockResolvedValue('seller-name');
        custody.settleNewOrder.mockResolvedValue(mockOrder(1) as never);

        await service.create(createOrderDto);

        expect(ordersRepository.create).toHaveBeenCalledTimes(1);
      });

      it('lets WP_MON_GONE from the live PC re-check through, writing nothing', async () => {
        listingsRepository.findManyByIds.mockResolvedValue([mockListing(1)]);
        listingsService.verifyStillInPc.mockRejectedValue(
          new ConflictException({ code: 'WP_MON_GONE' }),
        );

        await expect(service.create(createOrderDto)).rejects.toThrow(
          ConflictException,
        );
        expectNothingWritten();
      });
    });

    describe('PC re-check (RF-15)', () => {
      beforeEach(() => {
        ordersRepository.create.mockResolvedValue(mockOrder(1));
        listingsService.toEntities.mockResolvedValue([]);
        listingsRepository.findSellerUsername.mockResolvedValue('seller-name');
        custody.settleNewOrder.mockResolvedValue(mockOrder(1) as never);
      });

      it('checks the Pokémon listings when custody is manual', async () => {
        const listing = mockListing(1);
        listingsRepository.findManyByIds.mockResolvedValue([listing]);

        await service.create(createOrderDto);

        expect(listingsService.verifyStillInPc).toHaveBeenCalledWith([listing]);
      });

      it('checks a Lote as a whole: every member is re-read, one order line', async () => {
        const lot = {
          ...mockListing(1),
          kind: 'bundle',
          mons: [{ pokemonKey: 'a' }, { pokemonKey: 'b' }, { pokemonKey: 'c' }],
        } as unknown as ListingWithContents;
        listingsRepository.findManyByIds.mockResolvedValue([lot]);

        await service.create(createOrderDto);

        expect(listingsService.verifyStillInPc).toHaveBeenCalledWith([lot]);
      });

      it('does not check item listings: there is no PC to look in', async () => {
        listingsRepository.findManyByIds.mockResolvedValue([
          { ...mockListing(1), kind: 'item' },
        ]);

        await service.create(createOrderDto);

        expect(listingsService.verifyStillInPc).toHaveBeenCalledWith([]);
      });

      it('skips it under atomic custody, which takes the Pokémon for real', async () => {
        custody.isAtomic.mockReturnValue(true);
        listingsRepository.findManyByIds.mockResolvedValue([mockListing(1)]);

        await service.create(createOrderDto);

        expect(listingsService.verifyStillInPc).not.toHaveBeenCalled();
      });
    });
  });

  describe('getForViewer() (D34)', () => {
    beforeEach(() => {
      ordersRepository.findById.mockResolvedValue(mockOrder(1));
      listingsRepository.findManyByIds.mockResolvedValue([]);
      listingsService.toEntities.mockResolvedValue([]);
      listingsRepository.findSellerUsername.mockResolvedValue('name');
    });

    it.each([
      ['the buyer', 'buyer-uuid', false],
      ['a seller on a line', 'seller-uuid', false],
      ['a WINGULL2_ADMIN', 'someone-else', true],
    ])('admits %s', async (_who, uuid, isAdmin) => {
      const entity = await service.getForViewer(1, { uuid, isAdmin });
      expect(entity.id).toBe(1);
      expect(entity.incident).toBeNull();
    });

    it('answers 404, not 403, to anyone else', async () => {
      await expect(
        service.getForViewer(1, { uuid: 'nosy', isAdmin: false }),
      ).rejects.toThrow(NotFoundException);
    });

    it('answers 404 for an order that does not exist', async () => {
      ordersRepository.findById.mockResolvedValue(null);
      await expect(
        service.getForViewer(9, { uuid: 'buyer-uuid', isAdmin: true }),
      ).rejects.toThrow(NotFoundException);
    });

    it('maps the incident once there is one', async () => {
      const opened = new Date('2026-12-15T10:00:00Z');
      ordersRepository.findById.mockResolvedValue({
        ...mockOrder(1),
        status: 'revision',
        incidentReason: 'no_recibido',
        incidentText: 'No me ha llegado nada en tres días',
        incidentOpenedBy: 'buyer-uuid',
        incidentOpenedAt: opened,
      });

      const entity = await service.getForViewer(1, {
        uuid: 'buyer-uuid',
        isAdmin: false,
      });

      expect(entity.incident).toEqual({
        reason: 'no_recibido',
        text: 'No me ha llegado nada en tres días',
        openedBy: 'buyer-uuid',
        openedAt: opened,
        resolution: null,
        resolvedBy: null,
        resolvedAt: null,
      });
    });
  });

  describe('lifecycle', () => {
    beforeEach(() => {
      ordersRepository.findById.mockResolvedValue(mockOrder(1));
      listingsRepository.findManyByIds.mockResolvedValue([]);
      listingsService.toEntities.mockResolvedValue([]);
      listingsRepository.findSellerUsername.mockResolvedValue('name');
    });

    it('cancel tells the buyer AND the sellers (N6)', async () => {
      await service.cancel(1, 'buyer-uuid');

      expect(custody.cancelOrder).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1 }),
        'buyer',
      );
      expect(notify.orderCancelled).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1, buyerUuid: 'buyer-uuid' }),
      );
    });

    it('cancel by a seller is passed to custody as the seller', async () => {
      await service.cancel(1, 'seller-uuid');

      expect(custody.cancelOrder).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1 }),
        'seller',
      );
    });

    it('cancel by a stranger is refused before custody is touched', async () => {
      await expect(service.cancel(1, 'stranger')).rejects.toThrow(
        ForbiddenException,
      );
      expect(custody.cancelOrder).not.toHaveBeenCalled();
    });

    it('openIncident and resolveIncident delegate to custody with the acting uuid', async () => {
      await service.openIncident(1, 'buyer-uuid', {
        reason: 'no_recibido',
        text: 'No me ha llegado nada',
        actorUuid: 'buyer-uuid',
      } as any);
      expect(custody.openIncident).toHaveBeenCalledWith(1, 'buyer-uuid', {
        reason: 'no_recibido',
        text: 'No me ha llegado nada',
        actorUuid: 'buyer-uuid',
      });

      await service.resolveIncident(1, 'admin-uuid', {
        resolution: 'devolver',
      } as any);
      expect(custody.resolveIncident).toHaveBeenCalledWith(
        1,
        'admin-uuid',
        'devolver',
      );
    });
  });

  describe('reviewedSellers on the order reads (RF-39)', () => {
    beforeEach(() => {
      ordersRepository.findByBuyer.mockResolvedValue([
        mockOrder(1),
        mockOrder(2),
      ]);
      ordersRepository.findBySeller.mockResolvedValue([]);
      listingsRepository.findManyByIds.mockResolvedValue([]);
      listingsService.toEntities.mockResolvedValue([]);
      listingsRepository.findSellerUsername.mockResolvedValue('name');
    });

    it('is empty before any review', async () => {
      const list = await service.findByUser('buyer-uuid');
      expect(list.map((o) => o.reviewedSellers)).toEqual([[], []]);
    });

    it('is filled after a review, from ONE batched query, buyer reviews only', async () => {
      tradingRepository.findReviewedSellersByOrders.mockResolvedValue([
        { orderId: 2, reviewerUuid: 'buyer-uuid', sellerUuid: 'seller-uuid' },
        { orderId: 1, reviewerUuid: 'other', sellerUuid: 'seller-uuid' },
      ]);
      const list = await service.findByUser('buyer-uuid');
      expect(
        tradingRepository.findReviewedSellersByOrders,
      ).toHaveBeenCalledTimes(1);
      const byId = new Map(list.map((o) => [o.id, o.reviewedSellers]));
      expect(byId.get(2)).toEqual(['seller-uuid']);
      expect(byId.get(1)).toEqual([]);
    });
  });

  describe('createReview() — one per seller (N4)', () => {
    const twoSellers = (status = 'completado') => {
      const base = mockOrder(1);
      return {
        ...base,
        status,
        lines: [
          { ...base.lines[0], id: 1, sellerUuid: 'seller-a' },
          { ...base.lines[0], id: 2, sellerUuid: 'seller-b' },
        ],
      } as OrderWithLines;
    };
    const dto = (over: Record<string, unknown> = {}) => ({
      orderId: 1,
      reviewerUuid: 'buyer-uuid',
      rating: 5,
      ...over,
    });

    beforeEach(() => {
      ordersRepository.findById.mockResolvedValue(twoSellers());
      tradingRepository.findExistingReview.mockResolvedValue(null);
      tradingRepository.createReview.mockImplementation(async (d: any) => ({
        id: 9,
        createdAt: new Date(),
        body: null,
        ...d,
      }));
      listingsRepository.findSellerUsername.mockResolvedValue('name');
    });

    it('defaults to the first line seller for clients without sellerUuid', async () => {
      await service.createReview(dto());
      expect(tradingRepository.findExistingReview).toHaveBeenCalledWith(
        1,
        'buyer-uuid',
        'seller-a',
      );
      expect(tradingRepository.createReview).toHaveBeenCalledWith(
        expect.objectContaining({ sellerUuid: 'seller-a' }),
      );
    });

    it('a multi-seller order takes one review per seller', async () => {
      await service.createReview(dto({ sellerUuid: 'seller-a' }));
      await service.createReview(dto({ sellerUuid: 'seller-b' }));
      expect(tradingRepository.createReview).toHaveBeenCalledTimes(2);
    });

    it('a second review of the same seller is a conflict', async () => {
      tradingRepository.findExistingReview.mockResolvedValue({ id: 1 } as any);
      await expect(
        service.createReview(dto({ sellerUuid: 'seller-b' })),
      ).rejects.toThrow(ConflictException);
      expect(tradingRepository.createReview).not.toHaveBeenCalled();
    });

    it('the unique key losing a race is the same conflict', async () => {
      tradingRepository.createReview.mockRejectedValue(
        Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }),
      );
      await expect(service.createReview(dto())).rejects.toThrow(
        ConflictException,
      );
    });

    it('refuses a seller with no line in the order', async () => {
      await expect(
        service.createReview(dto({ sellerUuid: 'stranger' })),
      ).rejects.toThrow(BadRequestException);
      expect(tradingRepository.createReview).not.toHaveBeenCalled();
    });

    it('refuses an order that is not completado, and a non-buyer', async () => {
      ordersRepository.findById.mockResolvedValue(twoSellers('escrow'));
      await expect(service.createReview(dto())).rejects.toThrow(
        BadRequestException,
      );
      ordersRepository.findById.mockResolvedValue(twoSellers());
      await expect(
        service.createReview(dto({ reviewerUuid: 'someone-else' })),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
