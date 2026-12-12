import { ForbiddenException } from '@nestjs/common';
import { NoteTurnService, TURN_REQUEST_COOLDOWN_MS } from './note-turn.service';
import { TURN_TTL_MS } from './document.service';

const ANA = '11111111-1111-1111-1111-111111111111';
const BEA = '22222222-2222-2222-2222-222222222222';
const T0 = new Date('2026-12-12T10:00:00.000Z');

describe('NoteTurnService', () => {
  const repo = {
    findDocumentById: jest.fn(),
    takeTurn: jest.fn(),
    releaseTurn: jest.fn(),
    findPlayerName: jest.fn(),
  };
  const documents = { assertRole: jest.fn() };
  const notifications = { createNotification: jest.fn() };
  let service: NoteTurnService;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers({ now: T0 });
    documents.assertRole.mockResolvedValue('editor');
    repo.findPlayerName.mockImplementation(async (uuid: string) =>
      uuid === ANA ? 'Ana' : 'Bea',
    );
    service = new NoteTurnService(
      repo as any,
      documents as any,
      notifications as any,
    );
  });

  afterEach(() => jest.useRealTimers());

  describe('take / heartbeat', () => {
    it('takes a free turn for 90 s from now', async () => {
      repo.takeTurn.mockResolvedValue(true);

      const state = await service.take(5, ANA);

      expect(documents.assertRole).toHaveBeenCalledWith(5, ANA, 'editor');
      expect(repo.takeTurn).toHaveBeenCalledWith(
        5,
        ANA,
        T0,
        new Date(T0.getTime() + TURN_TTL_MS),
      );
      expect(TURN_TTL_MS).toBe(90_000);
      expect(state).toEqual({
        taken: true,
        turn: {
          name: 'Ana',
          expiresAt: new Date(T0.getTime() + 90_000),
          mine: true,
        },
      });
    });

    it('a heartbeat 60 s later pushes the expiry to 90 s after that beat', async () => {
      repo.takeTurn.mockResolvedValue(true);
      await service.take(5, ANA);

      jest.setSystemTime(new Date(T0.getTime() + 60_000));
      const state = await service.heartbeat(5, ANA);

      expect(state.turn?.expiresAt).toEqual(new Date(T0.getTime() + 150_000));
    });

    it('reports who holds the turn when someone else does', async () => {
      repo.takeTurn.mockResolvedValue(false);
      repo.findDocumentById.mockResolvedValue({
        id: 5,
        turnUuid: ANA,
        turnExpiresAt: new Date(T0.getTime() + 30_000),
      });

      await expect(service.take(5, BEA)).resolves.toEqual({
        taken: false,
        turn: {
          name: 'Ana',
          expiresAt: new Date(T0.getTime() + 30_000),
          mine: false,
        },
      });
    });

    it('a lapsed turn is not reported as held', async () => {
      repo.takeTurn.mockResolvedValue(false);
      repo.findDocumentById.mockResolvedValue({
        id: 5,
        turnUuid: ANA,
        turnExpiresAt: new Date(T0.getTime() - 1),
      });

      await expect(service.take(5, BEA)).resolves.toEqual({
        taken: false,
        turn: null,
      });
    });

    it('a viewer cannot take the turn', async () => {
      documents.assertRole.mockRejectedValue(new ForbiddenException());

      await expect(service.take(5, BEA)).rejects.toThrow(ForbiddenException);
      expect(repo.takeTurn).not.toHaveBeenCalled();
    });
  });

  describe('release', () => {
    it('frees the turn only for the one holding it', async () => {
      repo.releaseTurn.mockResolvedValue(true);
      await expect(service.release(5, ANA)).resolves.toEqual({
        released: true,
      });
      expect(repo.releaseTurn).toHaveBeenCalledWith(5, ANA);

      repo.releaseTurn.mockResolvedValue(false);
      await expect(service.release(5, BEA)).resolves.toEqual({
        released: false,
      });
    });
  });

  describe('request', () => {
    const held = {
      id: 5,
      title: 'Equipo',
      turnUuid: ANA,
      turnExpiresAt: new Date(T0.getTime() + 60_000),
    };

    it('notifies the holder through the notification bell', async () => {
      repo.findDocumentById.mockResolvedValue(held);

      await expect(service.request(5, BEA)).resolves.toEqual({
        requested: true,
      });
      expect(notifications.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userUuid: ANA,
          type: 'note_turn_request',
          body: expect.stringContaining('Bea'),
        }),
      );
    });

    it('does nothing when the turn is free, lapsed or the caller’s own', async () => {
      for (const row of [
        { ...held, turnUuid: null, turnExpiresAt: null },
        { ...held, turnExpiresAt: new Date(T0.getTime() - 1) },
        { ...held, turnUuid: BEA },
      ]) {
        repo.findDocumentById.mockResolvedValue(row);
        await expect(service.request(5, BEA)).resolves.toEqual({
          requested: false,
        });
      }
      expect(notifications.createNotification).not.toHaveBeenCalled();
    });

    it('throttles a repeat request, then allows it after the cooldown', async () => {
      repo.findDocumentById.mockResolvedValue(held);

      await service.request(5, BEA);
      await expect(service.request(5, BEA)).resolves.toEqual({
        requested: false,
      });
      expect(notifications.createNotification).toHaveBeenCalledTimes(1);

      jest.setSystemTime(new Date(T0.getTime() + TURN_REQUEST_COOLDOWN_MS));
      await expect(service.request(5, BEA)).resolves.toEqual({
        requested: true,
      });
      expect(notifications.createNotification).toHaveBeenCalledTimes(2);
    });

    it('a viewer cannot ask for the turn', async () => {
      documents.assertRole.mockRejectedValue(new ForbiddenException());

      await expect(service.request(5, BEA)).rejects.toThrow(ForbiddenException);
      expect(notifications.createNotification).not.toHaveBeenCalled();
    });
  });
});
