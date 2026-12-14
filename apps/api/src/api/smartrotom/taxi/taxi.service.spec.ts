import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { TaxiService } from './taxi.service';
import { StarbankHouseAccountService } from '../starbank/services/starbank-house-account.service';
import { WingullFacadeService } from '../wingull/wingull.facade.service';
import { AuditoriaService } from '../gobierno/_shared/auditoria.service';
import { STARBANK_ACCOUNT_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { TaxiTripsRepository } from './repositories/taxi-trips.repository';
import { TaxiInvitationsService } from './services/taxi-invitations.service';
import { TAXI_ACCOUNT } from '../starbank/house-accounts';
import { TransactionType } from '../starbank/enums/transaction-type.enum';
import {
  BONOTAXI_CAP,
  BONOTAXI_EVERY,
  INVITE_RADIUS,
  MINIMUM_FARE,
  PRICE_PER_BLOCK,
} from './fare';

const UUID = 'player-uuid';
const STOP = {
  id: 'carretera',
  x: 400,
  y: 70,
  z: 0,
  world: 'minecraft:overworld',
};
// 300 blocks away on X, so the fare is deterministic: 100 + 300 * 0.5 = 250.
const ORIGIN = {
  online: true,
  x: 100,
  y: 64,
  z: 0,
  dimension: 'minecraft:overworld',
};
const EXPECTED_FARE = MINIMUM_FARE + 300 * PRICE_PER_BLOCK;

describe('TaxiService', () => {
  let service: TaxiService;

  const wingull = {
    getTaxiStops: jest.fn(),
    getPlayerPosition: jest.fn(),
    teleportPlayer: jest.fn(),
    teleportGroup: jest.fn(),
    sendMessage: jest.fn(),
  };
  const invitations = { acceptedFor: jest.fn(), complete: jest.fn() };
  const auditoria = { log: jest.fn() };
  const houseAccounts = { credit: jest.fn(), resolveAccountId: jest.fn() };
  const accountRepository = { findUserMainAccount: jest.fn() };
  const tripsRepository = {
    insert: jest.fn(),
    listByUuid: jest.fn(),
    bonoSealed: jest.fn(),
  };
  const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    wingull.getTaxiStops.mockResolvedValue([STOP]);
    wingull.getPlayerPosition.mockResolvedValue(ORIGIN);
    wingull.teleportPlayer.mockResolvedValue({ ok: true });
    accountRepository.findUserMainAccount.mockResolvedValue({
      id: 5,
      balance: 10_000,
    });
    houseAccounts.credit.mockResolvedValue(1842);
    houseAccounts.resolveAccountId.mockResolvedValue(7);
    tripsRepository.bonoSealed.mockResolvedValue(0);
    tripsRepository.insert.mockResolvedValue(4021);
    tripsRepository.listByUuid.mockResolvedValue([]);
    invitations.acceptedFor.mockReturnValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TaxiService,
        { provide: Logger, useValue: logger },
        { provide: WingullFacadeService, useValue: wingull },
        { provide: StarbankHouseAccountService, useValue: houseAccounts },
        { provide: AuditoriaService, useValue: auditoria },
        {
          provide: STARBANK_ACCOUNT_REPOSITORY_TOKEN,
          useValue: accountRepository,
        },
        { provide: TaxiTripsRepository, useValue: tripsRepository },
        { provide: TaxiInvitationsService, useValue: invitations },
      ],
    }).compile();

    service = module.get(TaxiService);
  });

  describe('a trip that works', () => {
    it('teleports before it charges', async () => {
      const order: string[] = [];
      wingull.teleportPlayer.mockImplementation(async () => {
        order.push('teleport');
        return { ok: true };
      });
      houseAccounts.credit.mockImplementation(async () => {
        order.push('charge');
        return 1842;
      });

      await service.takeTrip(STOP.id, UUID);

      expect(order).toEqual(['teleport', 'charge']);
    });

    it('charges the server-computed fare into the taxi account', async () => {
      const result = await service.takeTrip(STOP.id, UUID);

      expect(houseAccounts.credit).toHaveBeenCalledWith(
        TAXI_ACCOUNT,
        UUID,
        EXPECTED_FARE,
        TransactionType.COMPRA,
        'Taxi a carretera',
      );
      expect(result).toMatchObject({
        stopId: STOP.id,
        price: EXPECTED_FARE,
        transactionId: 1842,
        confirmedByPosition: false,
      });
    });

    // The trip history is reconstructed from the concept, so the prefix is a wire contract.
    it("writes the concept the passport reads back ('Taxi a <stop>')", async () => {
      await service.takeTrip(STOP.id, UUID);

      expect(houseAccounts.credit).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
        `Taxi a ${STOP.id}`,
      );
    });
  });

  describe('a trip that does not happen', () => {
    it.each([
      ['offline', UnprocessableEntityException],
      ['unknown_stop', NotFoundException],
      ['unsafe_arrival', ConflictException],
      ['in_dungeon_run', ConflictException],
      ['unauthorized', ServiceUnavailableException],
    ])('charges nothing when the mod answers %s', async (reason, expected) => {
      wingull.teleportPlayer.mockResolvedValue({
        ok: false,
        reason,
        status: 400,
        message: 'refused',
      });

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        expected as any,
      );
      expect(houseAccounts.credit).not.toHaveBeenCalled();
    });

    it('never teleports a player who cannot afford the fare', async () => {
      accountRepository.findUserMainAccount.mockResolvedValue({
        id: 5,
        balance: EXPECTED_FARE - 1,
      });

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        BadRequestException,
      );
      expect(wingull.teleportPlayer).not.toHaveBeenCalled();
    });

    it('refuses an offline player before asking the mod', async () => {
      wingull.getPlayerPosition.mockResolvedValue({ online: false });

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(wingull.teleportPlayer).not.toHaveBeenCalled();
    });

    it('refuses a stop the mod no longer serves', async () => {
      wingull.getTaxiStops.mockResolvedValue([]);

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        NotFoundException,
      );
      expect(wingull.teleportPlayer).not.toHaveBeenCalled();
    });
  });

  // The one ambiguous answer: the mod may or may not have moved the player, so the only
  // honest way to settle the fare is to look at where they are now.
  describe('an unconfirmed teleport', () => {
    beforeEach(() => {
      wingull.teleportPlayer.mockResolvedValue({
        ok: false,
        reason: 'unresolved',
        status: 503,
        message: 'Server busy',
      });
    });

    it('charges when the player turns out to be standing at the stop', async () => {
      wingull.getPlayerPosition
        .mockResolvedValueOnce(ORIGIN)
        .mockResolvedValueOnce({
          ...STOP,
          online: true,
          dimension: 'minecraft:overworld',
        });

      const result = await service.takeTrip(STOP.id, UUID);

      expect(result.confirmedByPosition).toBe(true);
      expect(houseAccounts.credit).toHaveBeenCalledWith(
        TAXI_ACCOUNT,
        UUID,
        EXPECTED_FARE,
        TransactionType.COMPRA,
        'Taxi a carretera',
      );
    });

    it('charges nothing when the player never moved', async () => {
      wingull.getPlayerPosition.mockResolvedValue(ORIGIN);

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(houseAccounts.credit).not.toHaveBeenCalled();
    });

    // A position read that fails cannot prove an arrival — the player keeps their money.
    it('charges nothing when the position cannot be read back', async () => {
      wingull.getPlayerPosition
        .mockResolvedValueOnce(ORIGIN)
        .mockRejectedValueOnce(new Error('server unreachable'));

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(houseAccounts.credit).not.toHaveBeenCalled();
    });

    it('charges nothing when the player has gone offline', async () => {
      wingull.getPlayerPosition
        .mockResolvedValueOnce(ORIGIN)
        .mockResolvedValueOnce({ online: false });

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(houseAccounts.credit).not.toHaveBeenCalled();
    });
  });

  // The residual risk of charging second: the player has already arrived, so this is an
  // unpaid trip and must be loud rather than silent.
  it('logs a debt when the fare cannot be taken after the player arrived', async () => {
    houseAccounts.credit.mockRejectedValue(new Error('ledger refused'));

    await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
      'ledger refused',
    );
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('unpaid trip'),
    );
  });

  describe('adminTeleport', () => {
    const ADMIN = 'admin-uuid';

    // The whole reason it does not reuse takeTrip: a zero-value trip would be a lie in a ledger
    // the passport reads back as travel history.
    it('moves the player without touching the ledger', async () => {
      await service.adminTeleport(STOP.id, UUID, ADMIN);

      expect(wingull.teleportPlayer).toHaveBeenCalledWith(STOP.id, UUID);
      expect(houseAccounts.credit).not.toHaveBeenCalled();
    });

    it('records who moved whom, where', async () => {
      await service.adminTeleport(STOP.id, UUID, ADMIN, 'griefing');

      expect(auditoria.log).toHaveBeenCalledWith({
        actorUuid: ADMIN,
        action: 'teleport',
        target: `jugador ${UUID} → ${STOP.id} (griefing)`,
        dep: 'administracion',
        source: 'actividad',
      });
    });

    it('tells the player they were moved', async () => {
      await service.adminTeleport(STOP.id, UUID, ADMIN);

      expect(wingull.sendMessage).toHaveBeenCalledWith(
        UUID,
        `Has sido trasladado a ${STOP.id} por un administrador`,
      );
    });

    // The player has already been moved; failing to tell them must not fail the action.
    it('succeeds even when the whisper fails', async () => {
      wingull.sendMessage.mockRejectedValue(new Error('offline'));

      await expect(
        service.adminTeleport(STOP.id, UUID, ADMIN),
      ).resolves.toBeUndefined();
      expect(auditoria.log).toHaveBeenCalled();
    });

    it('surfaces an offline player plainly and audits nothing', async () => {
      wingull.teleportPlayer.mockResolvedValue({
        ok: false,
        reason: 'offline',
        status: 422,
        message: 'Player not online',
      });

      await expect(service.adminTeleport(STOP.id, UUID, ADMIN)).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(auditoria.log).not.toHaveBeenCalled();
      expect(wingull.sendMessage).not.toHaveBeenCalled();
    });

    // No fare is at stake, so an unconfirmed teleport needs no position check — unlike a trip.
    it('does not read the position back on an unconfirmed teleport', async () => {
      wingull.teleportPlayer.mockResolvedValue({
        ok: false,
        reason: 'unresolved',
        status: 503,
        message: 'Server busy',
      });
      wingull.getPlayerPosition.mockClear();

      await expect(service.adminTeleport(STOP.id, UUID, ADMIN)).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(wingull.getPlayerPosition).not.toHaveBeenCalled();
    });
  });

  describe('getConfig', () => {
    it('serves the fare model, the Bonotaxi rules and the real service account id', async () => {
      await expect(service.getConfig()).resolves.toEqual({
        minimumFare: MINIMUM_FARE,
        pricePerBlock: PRICE_PER_BLOCK,
        serviceAccountId: 7,
        tripConceptPrefix: 'Taxi a ',
        bonotaxiEvery: BONOTAXI_EVERY,
        bonotaxiCap: BONOTAXI_CAP,
      });
    });
  });

  describe('quote and charge parity', () => {
    it.each([0, 3, 8, 9])(
      'quotes exactly what the trip charges with %i boxes sealed',
      async (sealed) => {
        tripsRepository.bonoSealed.mockResolvedValue(sealed);

        const quote = await service.quote(UUID, STOP.id);
        const trip = await service.takeTrip(STOP.id, UUID);

        expect(trip.charged).toBe(quote.total);
        expect(trip.fullFare).toBe(quote.base);
        expect(trip.discount).toBe(quote.discount);
        expect(trip.kind).toBe(quote.free ? 'free' : 'paid');
      },
    );

    it('prices from the server-read position and the stop, not from anything the caller sends', async () => {
      const quote = await service.quote(UUID, STOP.id);

      expect(wingull.getPlayerPosition).toHaveBeenCalledWith(UUID);
      expect(tripsRepository.bonoSealed).toHaveBeenCalledWith(UUID);
      expect(quote).toMatchObject({
        distance: 300,
        base: EXPECTED_FARE,
        distanceFare: EXPECTED_FARE - MINIMUM_FARE,
        discount: 0,
        total: EXPECTED_FARE,
        free: false,
        sealed: 0,
      });
    });

    it('refuses to quote for an offline player or an unknown stop', async () => {
      wingull.getPlayerPosition.mockResolvedValue({ online: false });
      await expect(service.quote(UUID, STOP.id)).rejects.toThrow(
        UnprocessableEntityException,
      );

      wingull.getTaxiStops.mockResolvedValue([]);
      await expect(service.quote(UUID, STOP.id)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('quote from an origin stop (Consulta)', () => {
    const ORIGIN_STOP = { ...STOP, id: 'centro', x: 100, z: 0 };

    beforeEach(() => {
      wingull.getTaxiStops.mockResolvedValue([STOP, ORIGIN_STOP]);
    });

    it('prices stop to stop without reading a position or the Bonotaxi', async () => {
      tripsRepository.bonoSealed.mockResolvedValue(9);

      const quote = await service.quote(UUID, STOP.id, ORIGIN_STOP.id);

      expect(wingull.getPlayerPosition).not.toHaveBeenCalled();
      expect(tripsRepository.bonoSealed).not.toHaveBeenCalled();
      expect(quote).toMatchObject({
        distance: 300,
        base: EXPECTED_FARE,
        discount: 0,
        total: EXPECTED_FARE,
        free: false,
        sealed: 0,
      });
    });

    it('refuses an origin stop that does not exist', async () => {
      await expect(service.quote(UUID, STOP.id, 'nope')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('myStatus', () => {
    it('reads the position of the uuid it is given and nobody else', async () => {
      wingull.getPlayerPosition.mockResolvedValue({
        ...ORIGIN,
        inDungeonRun: true,
      });

      const status = await service.myStatus(UUID);

      expect(wingull.getPlayerPosition).toHaveBeenCalledTimes(1);
      expect(wingull.getPlayerPosition).toHaveBeenCalledWith(UUID);
      expect(status).toMatchObject({
        online: true,
        x: 100,
        z: 0,
        dimension: 'minecraft:overworld',
        inDungeonRun: true,
      });
      expect(Number.isNaN(Date.parse(status.readAt))).toBe(false);
    });

    it('a game server that does not report the dungeon gives null, not false', async () => {
      wingull.getPlayerPosition.mockResolvedValue(ORIGIN);
      expect((await service.myStatus(UUID)).inDungeonRun).toBeNull();
    });

    it('offline is an ordinary answer with no coordinates', async () => {
      wingull.getPlayerPosition.mockResolvedValue({ online: false });
      expect(await service.myStatus(UUID)).toMatchObject({
        online: false,
        x: null,
        z: null,
        dimension: null,
        inDungeonRun: null,
      });
    });
  });

  describe('Bonotaxi', () => {
    // 3000 blocks away: the fare is 100 + 1500 = 1600, above the 1.500 cap.
    const FAR = { ...STOP, id: 'lejos', x: 3100 };

    it('records a paid trip, which seals the next box', async () => {
      tripsRepository.bonoSealed.mockResolvedValue(8);

      const result = await service.takeTrip(STOP.id, UUID);

      expect(result).toMatchObject({
        kind: 'paid',
        tripId: 4021,
        charged: EXPECTED_FARE,
      });
      expect(tripsRepository.insert).toHaveBeenCalledWith({
        uuid: UUID,
        stopId: STOP.id,
        distance: 300,
        fullFare: EXPECTED_FARE,
        charged: EXPECTED_FARE,
        kind: 'paid',
        riders: 0,
        transactionId: 1842,
      });
    });

    it('the 9th paid trip still pays; the box it seals is the 9th', async () => {
      tripsRepository.bonoSealed.mockResolvedValue(BONOTAXI_EVERY - 2);

      const quote = await service.quote(UUID, STOP.id);

      expect(quote).toMatchObject({
        free: false,
        sealed: 8,
        total: EXPECTED_FARE,
      });
    });

    it('the 10th trip is free: a base under the cap charges 0 and skips the ledger', async () => {
      tripsRepository.bonoSealed.mockResolvedValue(BONOTAXI_EVERY - 1);

      const result = await service.takeTrip(STOP.id, UUID);

      expect(houseAccounts.credit).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        kind: 'free',
        charged: 0,
        price: 0,
        fullFare: EXPECTED_FARE,
        discount: EXPECTED_FARE,
        transactionId: null,
        tripId: 4021,
      });
      expect(tripsRepository.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'free',
          charged: 0,
          transactionId: null,
        }),
      );
    });

    it('the 10th trip over the cap charges only the remainder', async () => {
      tripsRepository.bonoSealed.mockResolvedValue(BONOTAXI_EVERY - 1);
      wingull.getTaxiStops.mockResolvedValue([FAR]);

      const result = await service.takeTrip(FAR.id, UUID);

      expect(result).toMatchObject({
        kind: 'free',
        fullFare: 1600,
        discount: BONOTAXI_CAP,
        charged: 1600 - BONOTAXI_CAP,
      });
      expect(houseAccounts.credit).toHaveBeenCalledWith(
        TAXI_ACCOUNT,
        UUID,
        1600 - BONOTAXI_CAP,
        TransactionType.COMPRA,
        'Taxi a lejos',
      );
    });

    it('a free trip still travels first', async () => {
      tripsRepository.bonoSealed.mockResolvedValue(BONOTAXI_EVERY - 1);
      const order: string[] = [];
      wingull.teleportPlayer.mockImplementation(async () => {
        order.push('teleport');
        return { ok: true };
      });
      tripsRepository.insert.mockImplementation(async () => {
        order.push('row');
        return 1;
      });

      await service.takeTrip(STOP.id, UUID);

      expect(order).toEqual(['teleport', 'row']);
    });

    it('a failed trip writes no row and seals nothing', async () => {
      wingull.teleportPlayer.mockResolvedValue({
        ok: false,
        reason: 'unsafe_arrival',
        status: 409,
        message: 'no',
      });

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        ConflictException,
      );
      expect(tripsRepository.insert).not.toHaveBeenCalled();
      expect(houseAccounts.credit).not.toHaveBeenCalled();
    });

    it('a trip refused for funds writes no row either', async () => {
      accountRepository.findUserMainAccount.mockResolvedValue({
        id: 5,
        balance: 0,
      });

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        BadRequestException,
      );
      expect(tripsRepository.insert).not.toHaveBeenCalled();
    });

    it('a charge that fails after arrival writes no row (the debt is logged)', async () => {
      houseAccounts.credit.mockRejectedValue(new Error('ledger refused'));

      await expect(service.takeTrip(STOP.id, UUID)).rejects.toThrow(
        'ledger refused',
      );
      expect(tripsRepository.insert).not.toHaveBeenCalled();
    });

    it('a row insert failure after arrival is logged and does not fail the trip', async () => {
      tripsRepository.insert.mockRejectedValue(new Error('db down'));

      const result = await service.takeTrip(STOP.id, UUID);

      expect(result).toMatchObject({
        charged: EXPECTED_FARE,
        transactionId: 1842,
        tripId: null,
      });
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('unrecorded trip'),
      );
    });

    it('never asks the repository to count legacy rows: it asks only for the caller', async () => {
      await service.takeTrip(STOP.id, UUID);

      expect(tripsRepository.bonoSealed).toHaveBeenCalledWith(UUID);
    });
  });

  describe('listMyTrips', () => {
    const row = (id: number, over: Record<string, unknown> = {}) => ({
      id,
      uuid: UUID,
      stopId: 'carretera',
      distance: 300,
      fullFare: 250,
      charged: 250,
      kind: 'paid',
      transactionId: id + 1000,
      createdAt: new Date(Date.UTC(2026, 11, 8, 20, 15)),
      ...over,
    });

    it('reads the table for this uuid only', async () => {
      await service.listMyTrips(UUID);

      expect(tripsRepository.listByUuid).toHaveBeenCalledWith(UUID);
      expect(tripsRepository.bonoSealed).toHaveBeenCalledWith(UUID);
    });

    it('is not capped: 150 rows come back as 150 trips', async () => {
      tripsRepository.listByUuid.mockResolvedValue(
        Array.from({ length: 150 }, (_, i) => row(1000 - i)),
      );

      expect((await service.listMyTrips(UUID)).trips).toHaveLength(150);
    });

    it('keeps free and legacy rows, with kind, full fare and a null transaction', async () => {
      tripsRepository.listByUuid.mockResolvedValue([
        row(3, { kind: 'free', charged: 0, transactionId: null }),
        row(2, { kind: 'legacy' }),
      ]);

      const { trips } = await service.listMyTrips(UUID);

      expect(trips[0]).toEqual({
        id: 3,
        stopId: 'carretera',
        charged: 0,
        fullFare: 250,
        kind: 'free',
        distance: 300,
        transactionId: null,
        createdAt: '2026-12-08T20:15:00.000Z',
      });
      expect(trips[1].kind).toBe('legacy');
    });

    it('says since when: the oldest trip, or null with none', async () => {
      tripsRepository.listByUuid.mockResolvedValue([
        row(2),
        row(1, { createdAt: new Date(Date.UTC(2026, 11, 2, 20, 15)) }),
      ]);
      expect((await service.listMyTrips(UUID)).since).toBe(
        '2026-12-02T20:15:00.000Z',
      );

      tripsRepository.listByUuid.mockResolvedValue([]);
      expect((await service.listMyTrips(UUID)).since).toBeNull();
    });

    it('reports the Bonotaxi card and whether the next trip is free', async () => {
      tripsRepository.bonoSealed.mockResolvedValue(4);
      expect((await service.listMyTrips(UUID)).bono).toEqual({
        sealed: 4,
        freeNext: false,
      });

      tripsRepository.bonoSealed.mockResolvedValue(9);
      expect((await service.listMyTrips(UUID)).bono).toEqual({
        sealed: 9,
        freeNext: true,
      });
    });
  });

  // ── group trips (SL6) ──────────────────────────────────────────────────────
  describe('a group trip', () => {
    const RIDER_A = 'rider-a';
    const RIDER_B = 'rider-b';
    const invite = (id: string, riderUuid: string) => ({
      id,
      stopId: STOP.id,
      callerUuid: UUID,
      callerName: 'Caller',
      riderUuid,
      riderName: `Name ${riderUuid}`,
      status: 'accepted',
      expiresAt: new Date().toISOString(),
      outcome: null,
    });
    const SURCHARGE = Math.ceil(EXPECTED_FARE * 0.6);

    beforeEach(() => {
      invitations.acceptedFor.mockReturnValue([
        invite('i-a', RIDER_A),
        invite('i-b', RIDER_B),
      ]);
      wingull.teleportGroup.mockResolvedValue({
        ok: true,
        passengers: [
          { uuid: RIDER_A, outcome: 'ok' },
          { uuid: RIDER_B, outcome: 'ok' },
        ],
      });
    });

    it('quotes +60 % of the base per accepted rider, counted by the server', async () => {
      const quote = await service.quote(UUID, STOP.id);

      expect(invitations.acceptedFor).toHaveBeenCalledWith(UUID, STOP.id);
      expect(quote).toMatchObject({
        riders: 2,
        surcharge: 2 * SURCHARGE,
        total: EXPECTED_FARE + 2 * SURCHARGE,
      });
    });

    it('travels first, charges the full group fare second, in one group teleport', async () => {
      const order: string[] = [];
      wingull.teleportGroup.mockImplementation(async () => {
        order.push('teleport');
        return {
          ok: true,
          passengers: [
            { uuid: RIDER_A, outcome: 'ok' },
            { uuid: RIDER_B, outcome: 'ok' },
          ],
        };
      });
      houseAccounts.credit.mockImplementation(async () => {
        order.push('charge');
        return 1842;
      });

      const result = await service.takeTrip(STOP.id, UUID, [RIDER_A, RIDER_B]);

      expect(order).toEqual(['teleport', 'charge']);
      expect(wingull.teleportGroup).toHaveBeenCalledWith(
        STOP.id,
        UUID,
        [RIDER_A, RIDER_B],
        INVITE_RADIUS,
      );
      expect(wingull.teleportPlayer).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        charged: EXPECTED_FARE + 2 * SURCHARGE,
        fullFare: EXPECTED_FARE,
        riders: 2,
        leftBehind: [],
      });
      expect(houseAccounts.credit).toHaveBeenCalledWith(
        TAXI_ACCOUNT,
        UUID,
        EXPECTED_FARE + 2 * SURCHARGE,
        TransactionType.COMPRA,
        'Taxi a carretera',
      );
    });

    it('writes the caller row with riders = arrived and one guest row per arrived rider', async () => {
      await service.takeTrip(STOP.id, UUID, [RIDER_A, RIDER_B]);

      expect(tripsRepository.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          uuid: UUID,
          kind: 'paid',
          riders: 2,
          fullFare: EXPECTED_FARE,
          charged: EXPECTED_FARE + 2 * SURCHARGE,
        }),
      );
      for (const rider of [RIDER_A, RIDER_B]) {
        expect(tripsRepository.insert).toHaveBeenCalledWith(
          expect.objectContaining({
            uuid: rider,
            kind: 'guest',
            charged: 0,
            riders: 0,
            transactionId: null,
          }),
        );
      }
      expect(invitations.complete).toHaveBeenCalledWith('i-a', 'ok');
      expect(invitations.complete).toHaveBeenCalledWith('i-b', 'ok');
    });

    it('charges only the riders who arrived; a left-behind rider is not charged and gets no guest row', async () => {
      wingull.teleportGroup.mockResolvedValue({
        ok: true,
        passengers: [
          { uuid: RIDER_A, outcome: 'ok' },
          { uuid: RIDER_B, outcome: 'too_far' },
        ],
      });

      const result = await service.takeTrip(STOP.id, UUID, [RIDER_A, RIDER_B]);

      expect(result.charged).toBe(EXPECTED_FARE + SURCHARGE);
      expect(result.riders).toBe(1);
      expect(result.leftBehind).toEqual([`Name ${RIDER_B}`]);
      const guests = tripsRepository.insert.mock.calls
        .map(([row]) => row)
        .filter((row) => row.kind === 'guest');
      expect(guests.map((row) => row.uuid)).toEqual([RIDER_A]);
      expect(invitations.complete).toHaveBeenCalledWith('i-b', 'too_far');
    });

    it('still travels alone when every rider is left behind, charging the base only', async () => {
      wingull.teleportGroup.mockResolvedValue({
        ok: true,
        passengers: [
          { uuid: RIDER_A, outcome: 'offline' },
          { uuid: RIDER_B, outcome: 'unsafe' },
        ],
      });

      const result = await service.takeTrip(STOP.id, UUID, [RIDER_A, RIDER_B]);

      expect(result.charged).toBe(EXPECTED_FARE);
      expect(result.riders).toBe(0);
      expect(tripsRepository.insert).toHaveBeenCalledTimes(1);
    });

    it('charges nothing and records nothing when the caller cannot travel', async () => {
      wingull.teleportGroup.mockResolvedValue({
        ok: false,
        reason: 'unsafe_arrival',
        status: 409,
        message: 'no safe arrival',
      });

      await expect(
        service.takeTrip(STOP.id, UUID, [RIDER_A, RIDER_B]),
      ).rejects.toThrow(ConflictException);

      expect(houseAccounts.credit).not.toHaveBeenCalled();
      expect(tripsRepository.insert).not.toHaveBeenCalled();
    });

    it('a group fare the caller cannot afford never moves anyone', async () => {
      accountRepository.findUserMainAccount.mockResolvedValue({
        id: 5,
        balance: EXPECTED_FARE,
      });

      await expect(
        service.takeTrip(STOP.id, UUID, [RIDER_A, RIDER_B]),
      ).rejects.toThrow(BadRequestException);

      expect(wingull.teleportGroup).not.toHaveBeenCalled();
    });

    it('ignores riders who did not accept: only accepted invitations of this caller ride', async () => {
      invitations.acceptedFor.mockReturnValue([invite('i-a', RIDER_A)]);
      wingull.teleportGroup.mockResolvedValue({
        ok: true,
        passengers: [{ uuid: RIDER_A, outcome: 'ok' }],
      });

      const result = await service.takeTrip(STOP.id, UUID, [
        RIDER_A,
        'stranger',
      ]);

      expect(wingull.teleportGroup).toHaveBeenCalledWith(
        STOP.id,
        UUID,
        [RIDER_A],
        INVITE_RADIUS,
      );
      expect(result.riders).toBe(1);
    });

    it('a solo trip never touches the group route', async () => {
      await service.takeTrip(STOP.id, UUID);

      expect(wingull.teleportGroup).not.toHaveBeenCalled();
      expect(wingull.teleportPlayer).toHaveBeenCalled();
    });

    it('an old game server (no group route) refuses the trip and charges nothing', async () => {
      wingull.teleportGroup.mockResolvedValue({
        ok: false,
        reason: 'not_available',
        status: 404,
        message: 'Not Found',
      });

      await expect(service.takeTrip(STOP.id, UUID, [RIDER_A])).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(houseAccounts.credit).not.toHaveBeenCalled();
    });

    it('the Bonotaxi discounts the base only: a free group trip still charges the riders', async () => {
      tripsRepository.bonoSealed.mockResolvedValue(BONOTAXI_EVERY - 1);

      const result = await service.takeTrip(STOP.id, UUID, [RIDER_A, RIDER_B]);

      expect(result.kind).toBe('free');
      expect(result.discount).toBe(Math.min(EXPECTED_FARE, BONOTAXI_CAP));
      expect(result.charged).toBe(2 * SURCHARGE);
    });
  });
});
