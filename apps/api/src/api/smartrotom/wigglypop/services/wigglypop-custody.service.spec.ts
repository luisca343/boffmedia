import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import {
  WigglypopCustodyService,
  computeFee,
} from './wigglypop-custody.service';
import { WigglypopEscrowService } from './wigglypop-escrow.service';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import { WigglypopOrdersRepository } from '../repositories/wigglypop-orders.repository';
import { WigglypopListingsRepository } from '../repositories/wigglypop-listings.repository';
import { OutboxRepository } from '@api/outbox/repositories/outbox.repository';
import { WigglypopNotifyService } from './wigglypop-notify.service';

// The env module is read at call time by isAtomic(), so the flag is swapped per-test here.
jest.mock('@/config/env', () => ({
  env: { WIGGLYPOP_ATOMIC_CUSTODY: false },
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { env } = require('@/config/env');

const BUYER = 'buyer-uuid';
const SELLER = 'seller-uuid';

const makeOrder = (overrides: Record<string, any> = {}): any => ({
  id: 1,
  code: 'ORD-TEST',
  buyerUuid: BUYER,
  subtotal: 10000,
  fee: 250,
  total: 10250,
  status: 'escrow',
  escrowTxId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  lines: [
    {
      id: 11,
      orderId: 1,
      listingId: 101,
      sellerUuid: SELLER,
      kind: 'mon',
      qty: 1,
      unitPrice: 10000,
      lineTotal: 10000,
      deliveryStatus: 'pendiente',
      settleTxId: null,
      takenPayload: null,
      confirmedAt: null,
    },
  ],
  ...overrides,
});

const makeListing = (overrides: Record<string, any> = {}): any => ({
  id: 101,
  code: 'LST-TEST',
  sellerUuid: SELLER,
  kind: 'mon',
  status: 'reservado',
  title: 'Garchomp',
  mons: [
    {
      id: 1,
      listingId: 101,
      pokemonKey: 'abc123',
      sourceBox: 2,
      sourceIndex: 7,
      dex: 445,
    },
  ],
  items: [],
  ...overrides,
});

describe('WigglypopCustodyService', () => {
  let service: WigglypopCustodyService;

  const escrow = {
    hold: jest.fn(),
    release: jest.fn(),
    refund: jest.fn(),
  };
  const wingull = {
    takePokemon: jest.fn(),
    takeItems: jest.fn(),
    givePokemon: jest.fn(),
    giveItems: jest.fn(),
  };
  const ordersRepository = {
    findById: jest.fn(),
    setEscrowTx: jest.fn(),
    setStatus: jest.fn(),
    setStatusIf: jest.fn(),
    openIncident: jest.fn(),
    resolveIncident: jest.fn(),
    revertResolution: jest.fn(),
    findRotomAdminUuids: jest.fn(),
    setLineDelivery: jest.fn(),
    setLineDeliveryIf: jest.fn(),
    setAllLinesDelivery: jest.fn(),
    touch: jest.fn(),
    findStalled: jest.fn(),
  };
  const outbox = { enqueue: jest.fn(), enqueueTx: jest.fn() };
  const notify = {
    incidentOpened: jest.fn(),
    incidentResolved: jest.fn(),
  };
  const listingsRepository = {
    findManyByIds: jest.fn(),
    findById: jest.fn(),
    // THE status change, and the only thing that may free a custody lock (S9, D12): to
    // cancelado/vendido it deletes the lock, to activo it keeps it.
    transition: jest.fn(),
    // S12: Session tracking for divergence detection
    recordSession: jest.fn(),
    getActiveSessions: jest.fn(),
    countActiveSessions: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    env.WIGGLYPOP_ATOMIC_CUSTODY = false;

    escrow.hold.mockResolvedValue(9001);
    escrow.release.mockResolvedValue(9002);
    escrow.refund.mockResolvedValue(9003);
    ordersRepository.findById.mockImplementation(async () => makeOrder());
    // The conditional writes are the saga's claim primitive: `true` means "this
    // call won the line". Tests that need a lost race override it explicitly.
    ordersRepository.setLineDeliveryIf.mockResolvedValue(true);
    outbox.enqueue.mockResolvedValue(1);
    // Every conditional write wins by default; a test hands one back to simulate a lost race.
    ordersRepository.setStatusIf.mockResolvedValue(1);
    ordersRepository.openIncident.mockResolvedValue(1);
    ordersRepository.resolveIncident.mockResolvedValue(1);
    ordersRepository.revertResolution.mockResolvedValue(1);
    ordersRepository.findRotomAdminUuids.mockResolvedValue(['admin-uuid']);
    listingsRepository.transition.mockResolvedValue(1);
    listingsRepository.findManyByIds.mockResolvedValue([makeListing()]);
    listingsRepository.findById.mockResolvedValue(makeListing());
    // S12: Default to single session (no divergence)
    listingsRepository.recordSession.mockResolvedValue({
      uuid: BUYER,
      sessionId: 'test-session',
      createdAt: new Date(),
    });
    listingsRepository.getActiveSessions.mockResolvedValue(['test-session']);
    listingsRepository.countActiveSessions.mockResolvedValue(1);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WigglypopCustodyService,
        {
          provide: Logger,
          useValue: { log: jest.fn(), warn: jest.fn(), error: jest.fn() },
        },
        { provide: WigglypopEscrowService, useValue: escrow },
        { provide: WingullFacadeService, useValue: wingull },
        { provide: WigglypopOrdersRepository, useValue: ordersRepository },
        { provide: WigglypopListingsRepository, useValue: listingsRepository },
        { provide: OutboxRepository, useValue: outbox },
        { provide: WigglypopNotifyService, useValue: notify },
      ],
    }).compile();

    service = module.get(WigglypopCustodyService);
  });

  it('takes a 2.5% house fee, rounded', () => {
    expect(computeFee(10000)).toBe(250);
    expect(computeFee(999)).toBe(25);
    expect(computeFee(0)).toBe(0);
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('MANUAL custody (the flag is off — today’s default)', () => {
    it('is the default: an unset flag never runs the atomic path', () => {
      expect(service.isAtomic()).toBe(false);
    });

    it('moves the buyer’s money into escrow and parks the order there', async () => {
      const order = makeOrder();
      await service.settleNewOrder(order);

      expect(escrow.hold).toHaveBeenCalledTimes(1);
      expect(escrow.hold).toHaveBeenCalledWith(
        BUYER,
        10250,
        expect.stringContaining('ORD-TEST'),
      );
      expect(ordersRepository.setEscrowTx).toHaveBeenCalledWith(1, 9001);
      // Nothing is paid out to the seller yet.
      expect(escrow.release).not.toHaveBeenCalled();
    });

    // What the whole flag exists to prevent. The game server can give a Pokémon but cannot
    // take one, so a give with no matching take hands the buyer a COPY and leaves the seller
    // holding the original — the market would print Pokémon.
    it('NEVER calls givePokemon or giveItems — that would duplicate the Pokémon', async () => {
      const order = makeOrder();

      await service.settleNewOrder(order);
      await service.markTransferred(makeOrder({ status: 'escrow' }));
      await service.confirmOrder(
        makeOrder({ status: 'transferido', escrowTxId: 9001 }),
      );

      expect(wingull.givePokemon).not.toHaveBeenCalled();
      expect(wingull.giveItems).not.toHaveBeenCalled();
      // It must not TAKE either — the routes do not exist yet.
      expect(wingull.takePokemon).not.toHaveBeenCalled();
      expect(wingull.takeItems).not.toHaveBeenCalled();
    });

    it('does not move money when the seller marks the hand-off done', async () => {
      await service.markTransferred(makeOrder({ status: 'escrow' }));

      expect(escrow.hold).not.toHaveBeenCalled();
      expect(escrow.release).not.toHaveBeenCalled();
      expect(escrow.refund).not.toHaveBeenCalled();
      expect(ordersRepository.setStatusIf).toHaveBeenCalledWith(
        1,
        ['escrow'],
        'transferido',
      );
    });

    it('pays the seller only when the BUYER confirms', async () => {
      await service.confirmOrder(
        makeOrder({ status: 'transferido', escrowTxId: 9001 }),
      );

      expect(escrow.release).toHaveBeenCalledTimes(1);
      expect(escrow.release).toHaveBeenCalledWith(
        SELLER,
        10000, // the line total — the fee stays in the escrow account
        expect.stringContaining('ORD-TEST'),
      );
      expect(ordersRepository.setStatusIf).toHaveBeenCalledWith(
        1,
        ['transferido'],
        'completado',
      );
      // The sale goes through the transition, which is what frees the lock (RF-21).
      expect(listingsRepository.transition).toHaveBeenCalledWith(
        101,
        ['reservado', 'activo', 'pausado'],
        'vendido',
        undefined,
        expect.objectContaining({ soldFor: 10000, soldOrderId: 1 }),
      );
    });

    it('refuses to release escrow that was never taken', async () => {
      await expect(
        service.confirmOrder(
          makeOrder({ status: 'transferido', escrowTxId: null }),
        ),
      ).rejects.toThrow(BadRequestException);

      expect(escrow.release).not.toHaveBeenCalled();
    });

    it('refunds the buyer on cancel and puts the listing back on the shelf', async () => {
      await service.cancelOrder(
        makeOrder({ status: 'escrow', escrowTxId: 9001 }),
      );

      expect(escrow.refund).toHaveBeenCalledWith(
        BUYER,
        10250,
        expect.stringContaining('ORD-TEST'),
      );
      expect(ordersRepository.setStatusIf).toHaveBeenCalledWith(
        1,
        ['escrow'],
        'cancelado',
      );
      // Back on the shelf with its lock KEPT: reservado -> activo never frees it (defect b2).
      expect(listingsRepository.transition).toHaveBeenCalledWith(
        101,
        ['reservado'],
        'activo',
      );
      expect(listingsRepository.transition).not.toHaveBeenCalledWith(
        101,
        expect.anything(),
        'cancelado',
      );
    });

    it('does not refund an order that never took any money — that would MINT it', async () => {
      await service.cancelOrder(
        makeOrder({ status: 'escrow', escrowTxId: null }),
      );

      expect(escrow.refund).not.toHaveBeenCalled();
      expect(ordersRepository.setStatusIf).toHaveBeenCalledWith(
        1,
        ['escrow'],
        'cancelado',
      );
    });

    // D11: the order and its reservation are written BEFORE the charge, so a refused charge
    // used to leave an unpayable order and a listing stuck on «reservado».
    it('compensates a refused charge: order cancelado, listing back to activo with its lock kept, nothing refunded', async () => {
      escrow.hold.mockRejectedValue(
        new BadRequestException('insufficient funds'),
      );

      const err: any = await service
        .settleNewOrder(makeOrder())
        .catch((e) => e);

      expect(err).toBeInstanceOf(BadRequestException);
      expect(err.getResponse().code).toBe('WP_INSUFFICIENT_FUNDS');
      expect(ordersRepository.setStatusIf).toHaveBeenCalledWith(
        1,
        ['escrow'],
        'cancelado',
      );
      expect(listingsRepository.transition).toHaveBeenCalledWith(
        101,
        ['reservado'],
        'activo',
      );
      expect(escrow.refund).not.toHaveBeenCalled();
      expect(ordersRepository.setEscrowTx).not.toHaveBeenCalled();
    });

    it("does not relabel a failure of ours as the buyer's balance", async () => {
      const boom = new Error('db is down');
      escrow.hold.mockRejectedValue(boom);

      await expect(service.settleNewOrder(makeOrder())).rejects.toBe(boom);
      // It still cleans up after itself.
      expect(listingsRepository.transition).toHaveBeenCalledWith(
        101,
        ['reservado'],
        'activo',
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('idempotency (never double-charge, never double-pay)', () => {
    it('does not charge twice when the order already holds escrow', async () => {
      await service.settleNewOrder(makeOrder({ escrowTxId: 9001 }));

      expect(escrow.hold).not.toHaveBeenCalled();
    });

    it('does not pay a seller twice when /confirm is replayed', async () => {
      // The line already carries a settleTxId — it has been paid out.
      const alreadyPaid = makeOrder({
        status: 'transferido',
        escrowTxId: 9001,
        lines: [
          {
            ...makeOrder().lines[0],
            deliveryStatus: 'confirmado',
            settleTxId: 9002,
          },
        ],
      });

      await service.confirmOrder(alreadyPaid);

      expect(escrow.release).not.toHaveBeenCalled();
    });

    it('is a no-op when /confirm hits an already-completed order', async () => {
      await service.confirmOrder(
        makeOrder({ status: 'completado', escrowTxId: 9001 }),
      );

      expect(escrow.release).not.toHaveBeenCalled();
    });

    it('does not refund twice when /cancel is replayed', async () => {
      await service.cancelOrder(
        makeOrder({ status: 'cancelado', escrowTxId: 9001 }),
      );

      expect(escrow.refund).not.toHaveBeenCalled();
    });

    it('refuses to cancel an order that already completed', async () => {
      await expect(
        service.cancelOrder(
          makeOrder({ status: 'completado', escrowTxId: 9001 }),
        ),
      ).rejects.toThrow(BadRequestException);

      expect(escrow.refund).not.toHaveBeenCalled();
    });

    it('is a no-op when /transferred is replayed', async () => {
      await service.markTransferred(makeOrder({ status: 'transferido' }));

      expect(ordersRepository.setStatusIf).not.toHaveBeenCalled();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('ATOMIC custody (the flag is on — once the plugin ships take)', () => {
    beforeEach(() => {
      env.WIGGLYPOP_ATOMIC_CUSTODY = true;
      wingull.takePokemon.mockResolvedValue({ pokespec: 'garchomp lvl:100' });
      wingull.givePokemon.mockResolvedValue({ success: true });
    });

    it('reports itself as atomic', () => {
      expect(service.isAtomic()).toBe(true);
    });

    it('takes from the seller and charges the buyer, then hands delivery to the saga', async () => {
      await service.settleNewOrder(makeOrder());

      // Took the exact mon that was listed, at the slot it was listed from, against its hash.
      expect(wingull.takePokemon).toHaveBeenCalledWith(SELLER, 2, 7, 'abc123');
      expect(escrow.hold).toHaveBeenCalledWith(
        BUYER,
        10250,
        expect.any(String),
      );
      // Delivery is enqueued, NOT performed here. Doing it inline would hang the
      // buyer's request on the game server and turn a delivery failure into a 500
      // on an order that is already paid for.
      expect(outbox.enqueue).toHaveBeenCalledWith(
        'wigglypop:deliver-order',
        { orderId: 1 },
        'wigglypop:deliver:1',
      );
      expect(wingull.givePokemon).not.toHaveBeenCalled();
      expect(escrow.release).not.toHaveBeenCalled();
      expect(ordersRepository.setStatus).toHaveBeenLastCalledWith(
        1,
        'transferido',
      );
    });

    it('writes the intent marker BEFORE the take, so a crash leaves evidence', async () => {
      const order: string[] = [];
      ordersRepository.setLineDeliveryIf.mockImplementation(
        async (_id: number, _from: unknown, to: string) => {
          order.push(to);
          return true;
        },
      );
      wingull.takePokemon.mockImplementation(async () => {
        order.push('takePokemon');
        return { pokespec: 'garchomp lvl:100' };
      });

      await service.settleNewOrder(makeOrder());

      expect(order.slice(0, 3)).toEqual(['tomando', 'takePokemon', 'tomado']);
    });

    it('rolls the marker back to pendiente when the take REFUSES, so it can be retried', async () => {
      wingull.takePokemon.mockRejectedValue(new Error('slot mismatch'));

      await expect(service.settleNewOrder(makeOrder())).rejects.toThrow(
        ConflictException,
      );

      expect(ordersRepository.setLineDeliveryIf).toHaveBeenCalledWith(
        11,
        'tomando',
        'pendiente',
      );
    });

    it('sends a PARTLY taken bundle to review instead of pretending it is untouched', async () => {
      listingsRepository.findManyByIds.mockResolvedValue([
        makeListing({
          kind: 'bundle',
          mons: [
            {
              id: 1,
              listingId: 101,
              pokemonKey: 'a',
              sourceBox: 1,
              sourceIndex: 1,
              dex: 1,
            },
            {
              id: 2,
              listingId: 101,
              pokemonKey: 'b',
              sourceBox: 1,
              sourceIndex: 2,
              dex: 2,
            },
          ],
        }),
      ]);
      // The first mon leaves the PC; the second take refuses. There is no payload
      // recorded for the one that already moved.
      wingull.takePokemon
        .mockResolvedValueOnce({ pokespec: 'garchomp lvl:100' })
        .mockRejectedValueOnce(new Error('slot mismatch'));

      await expect(
        service.settleNewOrder(
          makeOrder({ lines: [{ ...makeOrder().lines[0], kind: 'bundle' }] }),
        ),
      ).rejects.toThrow(ConflictException);

      expect(ordersRepository.setLineDeliveryIf).toHaveBeenCalledWith(
        11,
        'tomando',
        'revision',
      );
    });

    it('takes BEFORE it charges — the ordering is the whole safety property', async () => {
      const calls: string[] = [];
      wingull.takePokemon.mockImplementation(async () => {
        calls.push('take');
        return { pokespec: 'garchomp lvl:100' };
      });
      escrow.hold.mockImplementation(async () => {
        calls.push('hold');
        return 9001;
      });

      await service.settleNewOrder(makeOrder());

      expect(calls).toEqual(['take', 'hold']);
    });

    // The headline guarantee: a failed take must cost the buyer NOTHING.
    it('charges NOTHING when the take fails, and cancels the order', async () => {
      wingull.takePokemon.mockRejectedValue(
        new Error('takepokemon 404 — plugin route does not exist'),
      );

      const err: any = await service
        .settleNewOrder(makeOrder())
        .catch((e) => e);

      // WP_CUSTODY_TAKE_FAILED, 409.
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getStatus()).toBe(409);
      expect(JSON.stringify(err.getResponse())).toContain(
        'WP_CUSTODY_TAKE_FAILED',
      );

      expect(escrow.hold).not.toHaveBeenCalled();
      expect(escrow.release).not.toHaveBeenCalled();
      expect(escrow.refund).not.toHaveBeenCalled();
      expect(wingull.givePokemon).not.toHaveBeenCalled();
      expect(ordersRepository.setStatus).toHaveBeenCalledWith(1, 'cancelado');
      // The listing is cancelled (its custody lock is freed by that transition), not relisted.
      expect(listingsRepository.transition).toHaveBeenCalledWith(
        expect.any(Number),
        ['reservado', 'activo', 'pausado'],
        'cancelado',
      );
      expect(listingsRepository.transition).not.toHaveBeenCalledWith(
        expect.any(Number),
        expect.anything(),
        'activo',
      );
    });

    it('rolls back: a take that fails midway hands the already-taken mons back to their sellers', async () => {
      const twoLines = makeOrder({
        subtotal: 20000,
        total: 20500,
        lines: [
          {
            ...makeOrder().lines[0],
            id: 11,
            listingId: 101,
            sellerUuid: 'seller-a',
          },
          {
            ...makeOrder().lines[0],
            id: 12,
            listingId: 102,
            sellerUuid: 'seller-b',
          },
        ],
      });
      listingsRepository.findManyByIds.mockResolvedValue([
        makeListing({ id: 101, sellerUuid: 'seller-a' }),
        makeListing({ id: 102, sellerUuid: 'seller-b' }),
      ]);

      // The first take succeeds; the second blows up.
      wingull.takePokemon
        .mockResolvedValueOnce({ pokespec: 'garchomp lvl:100' })
        .mockRejectedValueOnce(new Error('slot no longer matches expectedKey'));

      await expect(service.settleNewOrder(twoLines)).rejects.toThrow(
        ConflictException,
      );

      // seller-a's Pokémon is handed straight back to seller-a — NOT to the buyer.
      expect(wingull.givePokemon).toHaveBeenCalledTimes(1);
      expect(wingull.givePokemon).toHaveBeenCalledWith(
        'seller-a',
        'garchomp lvl:100',
        true,
      );
      // And nobody was charged a thing.
      expect(escrow.hold).not.toHaveBeenCalled();
      expect(escrow.refund).not.toHaveBeenCalled();
    });

    it('gives the goods back to the sellers when the BUYER cannot pay', async () => {
      escrow.hold.mockRejectedValue(new Error('insufficient funds'));

      await expect(service.settleNewOrder(makeOrder())).rejects.toThrow(
        BadRequestException,
      );

      // Taken, then returned to the seller — the seller must not lose the mon over it.
      expect(wingull.takePokemon).toHaveBeenCalledTimes(1);
      expect(wingull.givePokemon).toHaveBeenCalledWith(
        SELLER,
        'garchomp lvl:100',
        true,
      );
      expect(escrow.release).not.toHaveBeenCalled();
      expect(ordersRepository.setStatus).toHaveBeenCalledWith(1, 'cancelado');
    });

    it('settles an items line against what was ACTUALLY taken, not what was asked for', async () => {
      listingsRepository.findManyByIds.mockResolvedValue([
        makeListing({
          kind: 'items',
          mons: [],
          items: [
            { id: 1, listingId: 101, itemId: 'pixelmon:rare_candy', qty: 10 },
          ],
        }),
      ]);
      // The player only actually had 6 of them.
      wingull.takeItems.mockResolvedValue({
        taken: [{ id: 'pixelmon:rare_candy', amount: 6 }],
      });
      const itemsOrder = makeOrder({
        lines: [{ ...makeOrder().lines[0], kind: 'items' }],
      });

      await service.settleNewOrder(itemsOrder);

      expect(wingull.takeItems).toHaveBeenCalledWith(SELLER, [
        { id: 'pixelmon:rare_candy', amount: 10 },
      ]);
      // What was ACTUALLY taken is persisted, because that — not the listing
      // snapshot — is what the saga will hand the buyer once it delivers.
      expect(ordersRepository.setLineDeliveryIf).toHaveBeenCalledWith(
        11,
        'tomando',
        'tomado',
        { takenPayload: { taken: [{ id: 'pixelmon:rare_candy', amount: 6 }] } },
      );
    });

    it('does not re-take or re-charge a line that already completed', async () => {
      const replayed = makeOrder({
        escrowTxId: 9001,
        lines: [
          {
            ...makeOrder().lines[0],
            deliveryStatus: 'confirmado',
            settleTxId: 9002,
          },
        ],
      });

      await service.settleNewOrder(replayed);

      expect(wingull.takePokemon).not.toHaveBeenCalled();
      expect(escrow.hold).not.toHaveBeenCalled();
      expect(escrow.release).not.toHaveBeenCalled();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('S12: Concurrent session divergence detection (logging only)', () => {
    let logger: any;

    beforeEach(async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          WigglypopCustodyService,
          {
            provide: Logger,
            useValue: {
              log: jest.fn(),
              warn: jest.fn(),
              error: jest.fn(),
            },
          },
          { provide: WigglypopEscrowService, useValue: escrow },
          { provide: WingullFacadeService, useValue: wingull },
          { provide: WigglypopOrdersRepository, useValue: ordersRepository },
          {
            provide: WigglypopListingsRepository,
            useValue: listingsRepository,
          },
          { provide: OutboxRepository, useValue: outbox },
          { provide: WigglypopNotifyService, useValue: notify },
        ],
      }).compile();

      service = module.get(WigglypopCustodyService);
      logger = module.get(Logger);
    });

    it('logs a divergence warning when multiple sessions act on custody for the same UUID', async () => {
      // Simulate two concurrent sessions acting on the buyer's UUID
      listingsRepository.getActiveSessions.mockResolvedValue([
        'session-1',
        'session-2',
      ]);

      await service.settleNewOrder(makeOrder());

      // Verify divergence warning was logged
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Wigglypop S12 divergence detected: UUID ' + BUYER,
        ),
      );
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('2 concurrent sessions'),
      );
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('Operation: settleNewOrder'),
      );
    });

    it('does not log when only one session is active (normal case)', async () => {
      listingsRepository.getActiveSessions.mockResolvedValue(['session-1']);

      await service.settleNewOrder(makeOrder());

      // Warn should not be called for single session
      expect(logger.warn).not.toHaveBeenCalledWith(
        expect.stringContaining('S12 divergence detected'),
      );
    });

    it('continues operation if divergence check fails (non-blocking)', async () => {
      // Divergence check throws an error
      listingsRepository.getActiveSessions.mockRejectedValue(
        new Error('database error'),
      );

      // Should not throw, should proceed with order settlement
      await service.settleNewOrder(makeOrder());

      // The order should still be settled
      expect(escrow.hold).toHaveBeenCalled();
      // Error should be logged but not re-thrown
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('S12: divergence check failed'),
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('cancel is closed once delivery is claimed (RF-20, defect a)', () => {
    const lockedCode = async (p: Promise<unknown>) => {
      const err: any = await p.catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      return err.getResponse().code;
    };

    it.each(['transferido', 'revision'])(
      'refuses to cancel from %s with WP_ORDER_STATE_LOCKED and moves no money',
      async (status) => {
        const code = await lockedCode(
          service.cancelOrder(makeOrder({ status, escrowTxId: 9001 }), 'buyer'),
        );

        expect(code).toBe('WP_ORDER_STATE_LOCKED');
        expect(escrow.refund).not.toHaveBeenCalled();
        expect(ordersRepository.setStatusIf).not.toHaveBeenCalled();
        expect(listingsRepository.transition).not.toHaveBeenCalled();
      },
    );

    it('refuses the SELLER too: nobody walks away after the hand-off', async () => {
      await lockedCode(
        service.cancelOrder(
          makeOrder({ status: 'transferido', escrowTxId: 9001 }),
          'seller',
        ),
      );
      expect(escrow.refund).not.toHaveBeenCalled();
    });

    it('loses the race cleanly: a cancel that lands after the seller claimed delivery refunds nothing', async () => {
      // The order read says `escrow`, but by the time the conditional write runs it is not.
      ordersRepository.setStatusIf.mockResolvedValue(0);

      await lockedCode(
        service.cancelOrder(makeOrder({ status: 'escrow', escrowTxId: 9001 })),
      );

      expect(escrow.refund).not.toHaveBeenCalled();
      expect(listingsRepository.transition).not.toHaveBeenCalled();
    });

    it('hands the claim back if the refund itself fails, so the cancel can be retried', async () => {
      escrow.refund.mockRejectedValue(new Error('bank down'));

      await expect(
        service.cancelOrder(makeOrder({ status: 'escrow', escrowTxId: 9001 })),
      ).rejects.toThrow('bank down');

      expect(ordersRepository.setStatusIf).toHaveBeenLastCalledWith(
        1,
        ['cancelado'],
        'escrow',
      );
      expect(listingsRepository.transition).not.toHaveBeenCalled();
    });

    it('lets the buyer confirm straight from escrow (D4) but never from revision', async () => {
      await service.confirmOrder(
        makeOrder({ status: 'escrow', escrowTxId: 9001 }),
      );
      expect(escrow.release).toHaveBeenCalledTimes(1);

      escrow.release.mockClear();
      await lockedCode(
        service.confirmOrder(
          makeOrder({ status: 'revision', escrowTxId: 9001 }),
        ),
      );
      expect(escrow.release).not.toHaveBeenCalled();
    });

    it('does not pay a seller when the confirm lost the race to a cancel', async () => {
      ordersRepository.setStatusIf.mockResolvedValue(0);

      await lockedCode(
        service.confirmOrder(
          makeOrder({ status: 'transferido', escrowTxId: 9001 }),
        ),
      );

      expect(escrow.release).not.toHaveBeenCalled();
    });

    it('hands the claim back if a payout fails, so the retry finishes the job', async () => {
      escrow.release.mockRejectedValue(new Error('bank down'));

      await expect(
        service.confirmOrder(
          makeOrder({ status: 'transferido', escrowTxId: 9001 }),
        ),
      ).rejects.toThrow('bank down');

      expect(ordersRepository.setStatusIf).toHaveBeenLastCalledWith(
        1,
        ['completado'],
        'transferido',
      );
      expect(listingsRepository.transition).not.toHaveBeenCalled();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('Pokémon lock follows the listing status (RF-21, defects b / b2)', () => {
    it('keeps the lock when a cancelled order puts the listing back to activo', async () => {
      await service.cancelOrder(
        makeOrder({ status: 'escrow', escrowTxId: 9001 }),
      );

      const targets = listingsRepository.transition.mock.calls.map((c) => c[2]);
      expect(targets).toEqual(['activo']); // activo never frees the lock
    });

    it('sells the listing through the transition on completion, once per line', async () => {
      await service.confirmOrder(
        makeOrder({ status: 'transferido', escrowTxId: 9001 }),
      );

      expect(listingsRepository.transition).toHaveBeenCalledTimes(1);
      expect(listingsRepository.transition.mock.calls[0][2]).toBe('vendido');
    });

    it('does not resurrect a listing someone else has since sold', async () => {
      // `reservado` is the only state a cancelled order may put back on the shelf.
      await service.cancelOrder(
        makeOrder({ status: 'escrow', escrowTxId: 9001 }),
      );

      expect(listingsRepository.transition.mock.calls[0][1]).toEqual([
        'reservado',
      ]);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('incidents (RF-23, RF-24)', () => {
    const dto = {
      reason: 'no_recibido',
      text: 'No me ha llegado nada.',
    } as any;

    describe('openIncident', () => {
      it('opens it from transferido for the buyer: revision, reason/text/opener recorded once', async () => {
        ordersRepository.findById.mockResolvedValue(
          makeOrder({ status: 'transferido', escrowTxId: 9001 }),
        );

        await service.openIncident(1, BUYER, dto);

        expect(ordersRepository.openIncident).toHaveBeenCalledWith(1, {
          reason: 'no_recibido',
          text: 'No me ha llegado nada.',
          openedBy: BUYER,
        });
        // Money stays where it is.
        expect(escrow.refund).not.toHaveBeenCalled();
        expect(escrow.release).not.toHaveBeenCalled();
      });

      it('lets a seller on the order open it too', async () => {
        ordersRepository.findById.mockResolvedValue(
          makeOrder({ status: 'transferido', escrowTxId: 9001 }),
        );

        await service.openIncident(1, SELLER, dto);

        expect(ordersRepository.openIncident).toHaveBeenCalledWith(
          1,
          expect.objectContaining({ openedBy: SELLER }),
        );
      });

      it('notifies the other party and every WINGULL2_ADMIN', async () => {
        ordersRepository.findById.mockResolvedValue(
          makeOrder({ status: 'transferido', escrowTxId: 9001 }),
        );

        await service.openIncident(1, BUYER, dto);

        expect(notify.incidentOpened).toHaveBeenCalledWith(
          expect.objectContaining({ id: 1 }),
          BUYER,
          [BUYER, SELLER],
          ['admin-uuid'],
        );
      });

      it('refuses a stranger', async () => {
        ordersRepository.findById.mockResolvedValue(
          makeOrder({ status: 'transferido' }),
        );

        await expect(service.openIncident(1, 'stranger', dto)).rejects.toThrow(
          ForbiddenException,
        );
        expect(ordersRepository.openIncident).not.toHaveBeenCalled();
      });

      it.each(['escrow', 'completado', 'cancelado', 'revision'])(
        'refuses from %s (only transferido, and revision already has its one)',
        async (status) => {
          ordersRepository.findById.mockResolvedValue(makeOrder({ status }));

          const err: any = await service
            .openIncident(1, BUYER, dto)
            .catch((e) => e);

          expect(err).toBeInstanceOf(ConflictException);
          expect(err.getResponse().code).toBe('WP_ORDER_STATE_LOCKED');
          expect(ordersRepository.openIncident).not.toHaveBeenCalled();
        },
      );

      it('opens only once: a racing second incident moves 0 rows and is refused', async () => {
        ordersRepository.findById.mockResolvedValue(
          makeOrder({ status: 'transferido' }),
        );
        ordersRepository.openIncident.mockResolvedValue(0);

        const err: any = await service
          .openIncident(1, SELLER, dto)
          .catch((e) => e);

        expect(err.getResponse().code).toBe('WP_ORDER_STATE_LOCKED');
        expect(notify.incidentOpened).not.toHaveBeenCalled();
      });

      it('answers 404 for an order that does not exist', async () => {
        ordersRepository.findById.mockResolvedValue(null);
        await expect(service.openIncident(9, BUYER, dto)).rejects.toThrow(
          NotFoundException,
        );
      });
    });

    describe('resolveIncident', () => {
      const inRevision = (over: Record<string, any> = {}) =>
        makeOrder({
          status: 'revision',
          escrowTxId: 9001,
          incidentReason: 'no_recibido',
          incidentText: 'No me ha llegado nada.',
          incidentOpenedBy: BUYER,
          incidentOpenedAt: new Date(),
          ...over,
        });

      it('liberar pays the seller, completes the order, sells the listing and notifies', async () => {
        ordersRepository.findById.mockResolvedValue(inRevision());

        await service.resolveIncident(1, 'admin-uuid', 'liberar');

        expect(ordersRepository.resolveIncident).toHaveBeenCalledWith(
          1,
          { resolution: 'liberar', resolvedBy: 'admin-uuid' },
          'completado',
        );
        expect(escrow.release).toHaveBeenCalledWith(
          SELLER,
          10000,
          expect.stringContaining('ORD-TEST'),
        );
        expect(escrow.refund).not.toHaveBeenCalled();
        expect(listingsRepository.transition).toHaveBeenCalledWith(
          101,
          expect.any(Array),
          'vendido',
          undefined,
          expect.any(Object),
        );
        expect(notify.incidentResolved).toHaveBeenCalledWith(
          expect.objectContaining({ id: 1 }),
          'liberar',
        );
      });

      it('devolver refunds the buyer, cancels the order and CANCELS the listing (not relisted)', async () => {
        ordersRepository.findById.mockResolvedValue(inRevision());

        await service.resolveIncident(1, 'admin-uuid', 'devolver');

        expect(ordersRepository.resolveIncident).toHaveBeenCalledWith(
          1,
          { resolution: 'devolver', resolvedBy: 'admin-uuid' },
          'cancelado',
        );
        expect(escrow.refund).toHaveBeenCalledWith(
          BUYER,
          10250,
          expect.stringContaining('ORD-TEST'),
        );
        expect(escrow.release).not.toHaveBeenCalled();
        // cancelado frees the lock; activo would have let a possibly-handed-over mon be sold again.
        expect(listingsRepository.transition).toHaveBeenCalledWith(
          101,
          ['reservado', 'activo', 'pausado'],
          'cancelado',
        );
        expect(notify.incidentResolved).toHaveBeenCalledWith(
          expect.objectContaining({ id: 1 }),
          'devolver',
        );
      });

      it('refuses a saga revision that has no incident (its goods may already have moved, D5)', async () => {
        ordersRepository.findById.mockResolvedValue(
          inRevision({ incidentOpenedAt: null, incidentReason: null }),
        );

        for (const resolution of ['liberar', 'devolver'] as const) {
          const err: any = await service
            .resolveIncident(1, 'admin-uuid', resolution)
            .catch((e) => e);
          expect(err).toBeInstanceOf(ConflictException);
          expect(err.getResponse().code).toBe('WP_ORDER_STATE_LOCKED');
        }
        expect(escrow.release).not.toHaveBeenCalled();
        expect(escrow.refund).not.toHaveBeenCalled();
      });

      it.each(['escrow', 'transferido', 'completado', 'cancelado'])(
        'refuses to resolve an order in %s',
        async (status) => {
          ordersRepository.findById.mockResolvedValue(inRevision({ status }));

          await expect(
            service.resolveIncident(1, 'admin-uuid', 'liberar'),
          ).rejects.toThrow(ConflictException);
          expect(escrow.release).not.toHaveBeenCalled();
        },
      );

      it('does not move money twice when two admins race: the loser claims 0 rows', async () => {
        ordersRepository.findById.mockResolvedValue(inRevision());
        ordersRepository.resolveIncident.mockResolvedValue(0);

        await expect(
          service.resolveIncident(1, 'admin-2', 'devolver'),
        ).rejects.toThrow(ConflictException);

        expect(escrow.refund).not.toHaveBeenCalled();
        expect(notify.incidentResolved).not.toHaveBeenCalled();
      });

      it('clears the resolution again if the money move fails, so the admin can retry', async () => {
        ordersRepository.findById.mockResolvedValue(inRevision());
        escrow.refund.mockRejectedValue(new Error('bank down'));

        await expect(
          service.resolveIncident(1, 'admin-uuid', 'devolver'),
        ).rejects.toThrow('bank down');

        expect(ordersRepository.revertResolution).toHaveBeenCalledWith(
          1,
          'cancelado',
        );
        expect(notify.incidentResolved).not.toHaveBeenCalled();
      });

      it('answers 404 for an order that does not exist', async () => {
        ordersRepository.findById.mockResolvedValue(null);
        await expect(
          service.resolveIncident(9, 'admin-uuid', 'liberar'),
        ).rejects.toThrow(NotFoundException);
      });
    });
  });
});
