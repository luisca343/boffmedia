import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { RegistrationService } from './registration.service';
import { TournamentsRepository } from '../repositories/tournaments.repository';

/**
 * Covers TN-3 (entrants are addressed through their tournament, and a seeded
 * entrant is not deletable) and TN-4 (capacity is counted under a row lock).
 */
describe('RegistrationService', () => {
  let service: RegistrationService;
  let repo: any;

  beforeEach(async () => {
    repo = {
      findById: jest.fn(),
      findParticipant: jest.fn(),
      findParticipantByUser: jest.fn().mockResolvedValue(undefined),
      findUserBasic: jest.fn().mockResolvedValue({ username: 'Ash' }),
      participantCounts: jest.fn().mockResolvedValue(new Map()),
      addParticipant: jest.fn().mockResolvedValue(42),
      addRosterMembers: jest.fn(),
      updateParticipant: jest.fn(),
      removeParticipant: jest.fn(),
      listMatches: jest.fn().mockResolvedValue([]),
      listRoster: jest.fn().mockResolvedValue([]),
      lockTournament: jest.fn(),
      update: jest.fn(),
    };
    repo.transaction = jest.fn((fn: (r: unknown) => unknown) => fn(repo));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegistrationService,
        { provide: TournamentsRepository, useValue: repo },
      ],
    }).compile();
    service = module.get(RegistrationService);
  });

  it('blocks manual additions and reactivation outside the published field', async () => {
    repo.lockTournament.mockResolvedValue({ id: 1, status: 'live' });
    repo.findParticipant.mockResolvedValue({
      id: 5,
      tournamentId: 1,
      status: 'dropped',
    });
    repo.listPhases = jest.fn().mockResolvedValue([{ id: 3, status: 'live' }]);
    repo.listPhaseEntrants = jest
      .fn()
      .mockResolvedValue([{ participantId: 7 }]);
    await expect(
      service.addParticipant(1, { name: 'Late' } as any),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.updateParticipant(1, 5, { status: 'active' }),
    ).rejects.toThrow(BadRequestException);
    expect(repo.addParticipant).not.toHaveBeenCalled();
    expect(repo.updateParticipant).not.toHaveBeenCalled();
  });

  describe('entrant ownership', () => {
    it('refuses to update an entrant belonging to another tournament', async () => {
      repo.lockTournament.mockResolvedValue({ id: 1, status: 'registration' });
      repo.findParticipant.mockResolvedValue({ id: 5, tournamentId: 999 });

      await expect(
        service.updateParticipant(1, 5, { seed: 2 } as any),
      ).rejects.toThrow(NotFoundException);
      expect(repo.updateParticipant).not.toHaveBeenCalled();
    });

    it('refuses to delete an entrant belonging to another tournament', async () => {
      repo.findParticipant.mockResolvedValue({ id: 5, tournamentId: 999 });

      await expect(service.removeParticipant(1, 5)).rejects.toThrow(
        NotFoundException,
      );
      expect(repo.removeParticipant).not.toHaveBeenCalled();
    });
  });

  describe('removeParticipant', () => {
    beforeEach(() => {
      repo.findParticipant.mockResolvedValue({ id: 5, tournamentId: 1 });
      repo.removeParticipant.mockResolvedValue({ success: true });
    });

    it('deletes an entrant that is not in the bracket yet', async () => {
      await expect(service.removeParticipant(1, 5)).resolves.toEqual({
        success: true,
      });
      expect(repo.removeParticipant).toHaveBeenCalledWith(5);
    });

    it('refuses once the entrant is seeded into a match', async () => {
      // The repository atomically checks that the participant is not in any match
      // under a row lock before deleting. The database FK (now RESTRICT) enforces
      // this at the schema level.
      repo.removeParticipant.mockResolvedValue({
        success: false,
        reason: 'in_bracket',
      });

      await expect(service.removeParticipant(1, 5)).rejects.toThrow(
        BadRequestException,
      );
      expect(repo.removeParticipant).toHaveBeenCalledWith(5);
    });
  });

  it('rejects a score arriving after closure under the same row lock', async () => {
    repo.lockTournament.mockResolvedValue({
      format: 'leaderboard',
      status: 'completed',
    });
    await expect(service.submitScore(1, 77, 10)).rejects.toThrow(
      'Submissions are closed',
    );
    expect(repo.updateParticipant).not.toHaveBeenCalled();
  });

  it('respects the field limit when submitting the first mark', async () => {
    repo.lockTournament.mockResolvedValue({
      format: 'leaderboard',
      status: 'registration',
      registrationOpen: true,
      maxParticipants: 1,
    });
    repo.participantCounts.mockResolvedValue(new Map([[1, 1]]));
    await expect(service.submitScore(1, 77, 10)).rejects.toThrow(
      'Tournament is full',
    );
    expect(repo.addParticipant).not.toHaveBeenCalled();
  });

  describe('register', () => {
    const open = {
      id: 1,
      status: 'registration',
      registrationOpen: true,
      startDate: null,
      competitorKind: 'solo',
      maxParticipants: 2,
    };

    beforeEach(() => {
      repo.lockTournament.mockResolvedValue(open);
      repo.usersForRegistration = jest.fn(async (ids: number[]) =>
        ids.map((id) => ({
          id,
          username: 'Player' + id,
          registeredId: participants.get(id)?.id,
          occupied: participants.size,
        })),
      );
      const participants = new Map<number, any>();
      repo.participantCounts.mockImplementation(
        async () => new Map([[1, participants.size]]),
      );
      repo.participantsForUsers = jest.fn(async (_id: number, ids: number[]) =>
        ids.flatMap((id) =>
          participants.has(id) ? [participants.get(id)] : [],
        ),
      );
      repo.insertParticipants = jest.fn(async (rows: any[]) => {
        for (const row of rows)
          participants.set(row.userId, { ...row, id: participants.size + 1 });
        return rows.map((row) => participants.get(row.userId));
      });
      repo.updateEntryFields = jest.fn();
    });

    it('maps bulk ids by user even if RETURNING is out of order', async () => {
      repo.lockTournament.mockResolvedValue({
        ...open,
        competitorKind: 'solo',
        maxParticipants: 16,
      });
      repo.trySoloBatch = jest.fn(async (_id: number, ids: number[]) =>
        [...ids].reverse().map((userId) => ({ id: userId + 200, userId })),
      );
      const ids = Array.from({ length: 16 }, (_, i) => i + 1);
      const results = await Promise.all(
        ids.map((uid) => service.register(1, uid, {})),
      );
      expect(results.map((x) => x.id)).toEqual(ids.map((i) => String(i + 200)));
      expect(repo.insertParticipants).not.toHaveBeenCalled();
    });

    it('falls back to ordered decisions when the whole batch cannot fit', async () => {
      repo.lockTournament.mockResolvedValue({
        ...open,
        competitorKind: 'solo',
        maxParticipants: 2,
      });
      repo.trySoloBatch = jest.fn(async () => []);
      const results = await Promise.allSettled(
        Array.from({ length: 16 }, (_, i) => service.register(1, i + 1, {})),
      );
      expect(repo.trySoloBatch).toHaveBeenCalledTimes(1);
      expect(results.filter((x) => x.status === 'fulfilled')).toHaveLength(2);
      expect(results[2]).toMatchObject({ reason: { status: 403 } });
    });

    it('detects an existing seat in a later registration batch', async () => {
      await service.register(1, 77, {});
      await expect(service.register(1, 77, {})).rejects.toMatchObject({
        status: 409,
      });
      expect(repo.insertParticipants).toHaveBeenCalledTimes(1);
    });

    it('rechecks registration after waiting for publication', async () => {
      repo.findById.mockResolvedValue(open);
      repo.lockTournament.mockResolvedValue({ ...open, status: 'live' });
      await expect(service.register(1, 77, {})).rejects.toThrow(
        ForbiddenException,
      );
      expect(repo.insertParticipants).not.toHaveBeenCalled();
    });

    it('counts capacity inside the locked transaction', async () => {
      repo.findById.mockResolvedValue(open);
      await service.register(1, 77, {} as any);

      expect(repo.transaction).toHaveBeenCalled();
      expect(repo.lockTournament).toHaveBeenCalledWith(1);
      // The count must not be read before the lock, or the cap is advisory.
      const lockOrder = repo.lockTournament.mock.invocationCallOrder[0];
      const countOrder = repo.usersForRegistration.mock.invocationCallOrder[0];
      expect(lockOrder).toBeLessThan(countOrder);
      expect(repo.insertParticipants).toHaveBeenCalled();
    });

    it('refuses when the tournament is already full', async () => {
      repo.findById.mockResolvedValue(open);
      repo.usersForRegistration.mockResolvedValue([{ id: 77, occupied: 2 }]);

      await expect(service.register(1, 77, {} as any)).rejects.toThrow(
        ForbiddenException,
      );
      expect(repo.insertParticipants).not.toHaveBeenCalled();
    });

    it('keeps duplicates and overflow out of a burst without failing accepted players', async () => {
      repo.findById.mockResolvedValue(open);
      const results = await Promise.allSettled(
        [77, 78, 78, 79].map((userId) => service.register(1, userId, {})),
      );
      expect(results.map((r) => r.status)).toEqual([
        'fulfilled',
        'fulfilled',
        'rejected',
        'rejected',
      ]);
      expect(results[2]).toMatchObject({ reason: { status: 409 } });
      expect(results[3]).toMatchObject({ reason: { status: 403 } });
      expect(
        repo.insertParticipants.mock.calls.flatMap(([rows]: any[]) =>
          rows.map((r: any) => r.userId),
        ),
      ).toEqual([77, 78]);
    });

    it('keeps check-in validation and updates scoped to each player', async () => {
      repo.lockTournament.mockResolvedValue({
        ...open,
        teamsheetRequired: true,
        checkInOpen: true,
      });
      repo.checkInSeats = jest.fn(async () => [
        { id: 1, userId: 77, hasSheet: 0 },
        { id: 2, userId: 78, hasSheet: 1 },
      ]);
      const results = await Promise.allSettled(
        [77, 77, 78, 79].map((uid) => service.setCheckIn(1, uid, true)),
      );
      expect(results.map((r) => r.status)).toEqual([
        'rejected',
        'rejected',
        'fulfilled',
        'rejected',
      ]);
      expect(repo.updateEntryFields).toHaveBeenLastCalledWith(
        1,
        'checkedInAt',
        new Map([[2, expect.any(Date)]]),
      );
    });

    it('keeps event membership checks per user under the tournament lock', async () => {
      repo.lockTournament.mockResolvedValue({ ...open, eventId: 10 });
      repo.registeredEventUsers = jest.fn().mockResolvedValue(new Set([78]));
      const results = await Promise.allSettled(
        [77, 78, 79].map((id) => service.register(1, id, {})),
      );
      expect(results.map((x) => x.status)).toEqual([
        'rejected',
        'fulfilled',
        'rejected',
      ]);
    });
    it('refuses when registration is closed', async () => {
      repo.lockTournament.mockResolvedValue({
        ...open,
        registrationOpen: false,
      });

      await expect(service.register(1, 77, {} as any)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
