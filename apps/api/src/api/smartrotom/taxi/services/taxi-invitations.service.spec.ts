import {
  GoneException,
  HttpException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  ACCEPTED_TTL_MS,
  INVITE_KEEP_MS,
  INVITE_TTL_MS,
  TaxiInvitationsService,
} from './taxi-invitations.service';
import { INVITE_RADIUS, MAX_RIDERS } from '../fare';

const CALLER = 'caller-uuid';
const RIDER = 'rider-uuid';
const OTHER = 'other-uuid';
const STOP = 'carretera';

/** The status of the plain HttpException thrown (the generic 400/403/404/409 of plan D9). */
const statusOf = async (run: () => unknown): Promise<number | null> => {
  try {
    await run();
    return null;
  } catch (error) {
    return error instanceof HttpException ? error.getStatus() : null;
  }
};

describe('TaxiInvitationsService', () => {
  let service: TaxiInvitationsService;
  let now: number;

  const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const wingull = {
    getTaxiStops: jest.fn(),
    getNearbyPlayers: jest.fn(),
    sendMessage: jest.fn(),
  };
  const people = { findUsernames: jest.fn() };

  const near = (...players: { uuid: string; distance: number }[]) =>
    wingull.getNearbyPlayers.mockResolvedValue({
      ok: true,
      players: players.map((p) => ({
        ...p,
        name: `n-${p.uuid}`,
        online: true,
      })),
    });

  beforeEach(() => {
    jest.clearAllMocks();
    now = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    wingull.getTaxiStops.mockResolvedValue([{ id: STOP }]);
    wingull.sendMessage.mockResolvedValue({});
    near({ uuid: RIDER, distance: 3 }, { uuid: OTHER, distance: 5 });
    people.findUsernames.mockResolvedValue(
      new Map([
        [CALLER, 'Caller'],
        [RIDER, 'Rider'],
        [OTHER, 'Other'],
      ]),
    );
    service = new TaxiInvitationsService(
      logger as any,
      wingull as any,
      people as any,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  describe('create', () => {
    it('creates a pending invitation, 30 s to answer, and whispers it once', async () => {
      const created = await service.create(CALLER, RIDER, STOP);

      expect(created).toMatchObject({
        stopId: STOP,
        callerUuid: CALLER,
        callerName: 'Caller',
        riderUuid: RIDER,
        riderName: 'Rider',
        status: 'pending',
        outcome: null,
      });
      expect(new Date(created.expiresAt).getTime()).toBe(now + INVITE_TTL_MS);
      expect(wingull.sendMessage).toHaveBeenCalledTimes(1);
      expect(wingull.sendMessage).toHaveBeenCalledWith(
        RIDER,
        'Caller te invita al taxi: abre Taxi en tu SmartRotom (30 s)',
      );
    });

    it('checks the radius against the game server, never against the browser', async () => {
      await service.create(CALLER, RIDER, STOP);
      expect(wingull.getNearbyPlayers).toHaveBeenCalledWith(
        CALLER,
        INVITE_RADIUS,
      );
    });

    it('refuses a rider who is not within the invite radius (409)', async () => {
      near({ uuid: OTHER, distance: 2 });
      expect(await statusOf(() => service.create(CALLER, RIDER, STOP))).toBe(
        409,
      );
      expect(wingull.sendMessage).not.toHaveBeenCalled();
    });

    it('refuses to invite yourself (400)', async () => {
      expect(await statusOf(() => service.create(CALLER, CALLER, STOP))).toBe(
        400,
      );
    });

    it('refuses an unknown stop (404)', async () => {
      wingull.getTaxiStops.mockResolvedValue([]);
      expect(await statusOf(() => service.create(CALLER, RIDER, STOP))).toBe(
        404,
      );
    });

    it('maps an offline caller to 422 and an old game server to 503', async () => {
      wingull.getNearbyPlayers.mockResolvedValue({
        ok: false,
        reason: 'offline',
      });
      await expect(service.create(CALLER, RIDER, STOP)).rejects.toThrow(
        UnprocessableEntityException,
      );
      wingull.getNearbyPlayers.mockResolvedValue({
        ok: false,
        reason: 'not_available',
      });
      await expect(service.create(CALLER, RIDER, STOP)).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('allows one pending invitation per rider', async () => {
      await service.create(CALLER, RIDER, STOP);
      expect(
        await statusOf(() => service.create('someone-else', RIDER, STOP)),
      ).toBe(409);
    });

    it('caps a caller at four live invitations', async () => {
      const riders = Array.from({ length: MAX_RIDERS + 1 }, (_, i) => `r${i}`);
      near(...riders.map((uuid) => ({ uuid, distance: 1 })));
      for (const uuid of riders.slice(0, MAX_RIDERS)) {
        await service.create(CALLER, uuid, STOP);
      }
      expect(
        await statusOf(() => service.create(CALLER, riders[MAX_RIDERS], STOP)),
      ).toBe(400);
    });

    it('still creates the invitation when the whisper fails', async () => {
      wingull.sendMessage.mockRejectedValue(new Error('offline'));
      await expect(service.create(CALLER, RIDER, STOP)).resolves.toMatchObject({
        status: 'pending',
      });
      expect(logger.warn).toHaveBeenCalled();
    });
  });

  describe('expiry (lazy, 30 s, no timer)', () => {
    it('a pending invitation lapses at 30 s and is no longer answerable', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);

      now += INVITE_TTL_MS - 1;
      expect(service.listFor(RIDER)[0].status).toBe('pending');

      now += 1;
      expect(service.listFor(RIDER)[0].status).toBe('expired');
      expect(() => service.respond(id, RIDER, true)).toThrow(GoneException);
    });

    it('a finished invitation is kept 60 s more, then forgotten', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      now += INVITE_TTL_MS;
      expect(service.listFor(CALLER)).toHaveLength(1);

      now += INVITE_KEEP_MS - 1;
      expect(service.listFor(CALLER)).toHaveLength(1);

      now += 1;
      expect(service.listFor(CALLER)).toHaveLength(0);
      // Unknown now: still a 410, never a 404 that would leak whether it ever existed.
      expect(() => service.respond(id, RIDER, true)).toThrow(GoneException);
    });

    it('an accepted rider waits for the caller up to the payment window, then it lapses', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      service.respond(id, RIDER, true);
      expect(service.acceptedFor(CALLER, STOP)).toHaveLength(1);

      now += ACCEPTED_TTL_MS;
      expect(service.acceptedFor(CALLER, STOP)).toHaveLength(0);
    });
  });

  describe('answering', () => {
    it('only the invited rider answers', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      expect(await statusOf(() => service.respond(id, OTHER, true))).toBe(403);
      expect(await statusOf(() => service.respond(id, CALLER, true))).toBe(403);
    });

    it('accept makes it count for the caller at that stop only', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      expect(service.respond(id, RIDER, true).status).toBe('accepted');

      expect(service.acceptedFor(CALLER, STOP).map((i) => i.riderUuid)).toEqual(
        [RIDER],
      );
      expect(service.acceptedFor(CALLER, 'otra')).toHaveLength(0);
      expect(service.acceptedFor(OTHER, STOP)).toHaveLength(0);
    });

    it('decline leaves nobody aboard', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      expect(service.respond(id, RIDER, false).status).toBe('declined');
      expect(service.acceptedFor(CALLER, STOP)).toHaveLength(0);
    });

    it('a second answer is gone (410 TAXI_INVITE_GONE)', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      service.respond(id, RIDER, true);

      let error: any;
      try {
        service.respond(id, RIDER, true);
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(GoneException);
      expect(error.getResponse()).toMatchObject({
        code: ApiErrorCode.TAXI_INVITE_GONE,
      });
    });

    it('withdraw then accept is gone', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      service.withdraw(id, CALLER);
      expect(() => service.respond(id, RIDER, true)).toThrow(GoneException);
    });
  });

  describe('withdrawing', () => {
    it('only the caller withdraws', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      expect(await statusOf(() => service.withdraw(id, RIDER))).toBe(403);
      expect(await statusOf(() => service.withdraw(id, OTHER))).toBe(403);
    });

    it('takes an accepted rider off the trip and hides it from both lists', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      service.respond(id, RIDER, true);
      service.withdraw(id, CALLER);

      expect(service.acceptedFor(CALLER, STOP)).toHaveLength(0);
      expect(service.listFor(CALLER)).toHaveLength(0);
      expect(service.listFor(RIDER)).toHaveLength(0);
    });

    it('withdrawing something already gone is not an error', async () => {
      expect(() => service.withdraw('nope', CALLER)).not.toThrow();
    });
  });

  describe('completing', () => {
    it('records how the rider fared, readable by both for a minute', async () => {
      const { id } = await service.create(CALLER, RIDER, STOP);
      service.respond(id, RIDER, true);
      service.complete(id, 'too_far');

      expect(service.listFor(RIDER)[0]).toMatchObject({
        status: 'done',
        outcome: 'too_far',
      });
      expect(service.listFor(CALLER)[0]).toMatchObject({ status: 'done' });
      expect(service.acceptedFor(CALLER, STOP)).toHaveLength(0);
    });
  });

  describe('nearby', () => {
    it('lists nearby players nearest first and flags who can be invited', async () => {
      near(
        { uuid: 'far', distance: INVITE_RADIUS + 4 },
        { uuid: RIDER, distance: 2 },
        { uuid: CALLER, distance: 0 },
      );
      const result = await service.nearby(CALLER);

      expect(result.available).toBe(true);
      expect(result.riders.map((r) => [r.uuid, r.canInvite])).toEqual([
        [RIDER, true],
        ['far', false],
      ]);
    });

    it('an old game server answers available:false, an offline caller 422', async () => {
      wingull.getNearbyPlayers.mockResolvedValue({
        ok: false,
        reason: 'not_available',
      });
      await expect(service.nearby(CALLER)).resolves.toMatchObject({
        available: false,
        riders: [],
      });

      wingull.getNearbyPlayers.mockResolvedValue({
        ok: false,
        reason: 'offline',
      });
      await expect(service.nearby(CALLER)).rejects.toThrow(
        UnprocessableEntityException,
      );
    });
  });
});
