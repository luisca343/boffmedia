import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StreakService } from './streak.service';
import { ARCADE_STREAK_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';

jest.mock('@api/smartrotom/_main/_config/daily-rewards.config', () => ({
  loadRewardsConfig: jest.fn().mockReturnValue({
    name: 'Season-1',
    totalDays: 7,
    rewards: [
      { day: 1, type: 'CURRENCY', amount: 100, description: 'Day 1 reward' },
      { day: 2, type: 'CURRENCY', amount: 150, description: 'Day 2 reward' },
      { day: 3, type: 'ITEM', amount: 1, description: 'Day 3 reward' },
      { day: 4, type: 'CURRENCY', amount: 200, description: 'Day 4 reward' },
      { day: 5, type: 'ITEM', amount: 1, description: 'Day 5 reward' },
      { day: 6, type: 'CURRENCY', amount: 250, description: 'Day 6 reward' },
      { day: 7, type: 'ITEM', amount: 1, description: 'Day 7 reward' },
    ],
  }),
}));

const mockRepo = {
  findByUuid: jest.fn(),
  findById: jest.fn(),
  createUserStreak: jest.fn(),
  withLockedStreak: jest.fn(),
  incrementStreakInTx: jest.fn(),
  resetStreak: jest.fn(),
  getStreakStats: jest.fn(),
  updateUserStreak: jest.fn(),
};

const UUID = 'player-uuid';

// Mid-morning in Madrid (winter): 2026-01-15 11:00 CET.
const NOW = new Date('2026-01-15T10:00:00.000Z');
// Claimed earlier in the same Arcade day (06:30 CET).
const CLAIMED_TODAY = new Date('2026-01-15T05:30:00.000Z');
// Claimed the previous Arcade day.
const CLAIMED_YESTERDAY = new Date('2026-01-14T10:00:00.000Z');

const mockStreak = {
  uuid: UUID,
  streak: 3,
  totalClaims: 3,
  lastClaimed: CLAIMED_YESTERDAY,
  lastBanner: 'Season-1',
};

const fakeTx = { marker: 'tx' };

describe('StreakService', () => {
  let service: StreakService;
  let lockedRow: any;

  afterEach(() => {
    jest.useRealTimers();
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.useFakeTimers({
      doNotFake: [
        'nextTick',
        'setImmediate',
        'clearImmediate',
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
      ],
    });
    jest.setSystemTime(NOW);
    // The repository opens the transaction; run the work on a fake handle with the given row.
    mockRepo.withLockedStreak.mockImplementation(
      async (_uuid: string, work: any) => work(fakeTx, lockedRow),
    );
    lockedRow = { ...mockStreak };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StreakService,
        { provide: ARCADE_STREAK_REPOSITORY_TOKEN, useValue: mockRepo },
      ],
    }).compile();

    service = module.get<StreakService>(StreakService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── getUserStreak ────────────────────────────────────────────────────────────

  describe('getUserStreak()', () => {
    it('returns streak data for existing user', async () => {
      mockRepo.findByUuid.mockResolvedValue(mockStreak);

      const result = await service.getUserStreak(UUID);

      expect(result.streak).toBe(3);
      expect(result.totalClaims).toBe(3);
      expect(result.currentBanner).toBe('Season-1');
      expect(result.totalDays).toBe(7);
      expect(result.nextResetTime).toBeDefined();
    });

    it('creates new streak record when none exists', async () => {
      mockRepo.findByUuid.mockResolvedValueOnce(null).mockResolvedValueOnce({
        ...mockStreak,
        streak: 0,
        totalClaims: 0,
        lastClaimed: NOW,
      });
      mockRepo.createUserStreak.mockResolvedValue({ insertId: 1 });

      const result = await service.getUserStreak(UUID);

      expect(mockRepo.createUserStreak).toHaveBeenCalledWith(
        expect.objectContaining({ uuid: UUID, streak: 0, totalClaims: 0 }),
      );
      expect(result.streak).toBe(0);
    });

    it('a fresh row (totalClaims 0) is not claimed today and is on day 1', async () => {
      mockRepo.findByUuid.mockResolvedValue({
        ...mockStreak,
        streak: 0,
        totalClaims: 0,
        lastClaimed: NOW,
      });

      const result = await service.getUserStreak(UUID);

      expect(result.claimedToday).toBe(false);
      expect(result.currentDay).toBe(1);
    });

    it('is claimed today when the last claim is in the same Arcade day', async () => {
      mockRepo.findByUuid.mockResolvedValue({
        ...mockStreak,
        lastClaimed: CLAIMED_TODAY,
      });

      const result = await service.getUserStreak(UUID);

      expect(result.claimedToday).toBe(true);
    });

    describe('Madrid 06:00 boundary', () => {
      const at = async (iso: string, lastClaimed: string) => {
        jest.setSystemTime(new Date(iso));
        mockRepo.findByUuid.mockResolvedValue({
          ...mockStreak,
          lastClaimed: new Date(lastClaimed),
        });
        return service.getUserStreak(UUID);
      };

      it('05:59 Madrid: still the previous day, claimed since the last 06:00, reset at 06:00 the same day', async () => {
        const result = await at('2026-01-15T04:59:00Z', '2026-01-14T05:30:00Z');
        expect(result.claimedToday).toBe(true);
        expect(result.nextResetTime).toBe('2026-01-15T05:00:00.000Z');
      });

      it('06:00 Madrid: a new day, the earlier claim no longer counts', async () => {
        const result = await at('2026-01-15T05:00:00Z', '2026-01-14T05:30:00Z');
        expect(result.claimedToday).toBe(false);
        expect(result.nextResetTime).toBe('2026-01-16T05:00:00.000Z');
      });

      it('fall-back day 2026-10-25: 05:59 CET is still the 24th, 06:00 CET is the 25th', async () => {
        const before = await at('2026-10-25T04:59:00Z', '2026-10-24T10:00:00Z');
        expect(before.claimedToday).toBe(true);
        expect(before.nextResetTime).toBe('2026-10-25T05:00:00.000Z');
        const after = await at('2026-10-25T05:00:00Z', '2026-10-24T10:00:00Z');
        expect(after.claimedToday).toBe(false);
        expect(after.nextResetTime).toBe('2026-10-26T05:00:00.000Z');
      });

      it('spring-forward day 2027-03-28: 05:59 CEST is still the 27th, 06:00 CEST is the 28th', async () => {
        const before = await at('2027-03-28T03:59:00Z', '2027-03-27T10:00:00Z');
        expect(before.claimedToday).toBe(true);
        expect(before.nextResetTime).toBe('2027-03-28T04:00:00.000Z');
        const after = await at('2027-03-28T04:00:00Z', '2027-03-27T10:00:00Z');
        expect(after.claimedToday).toBe(false);
        expect(after.nextResetTime).toBe('2027-03-29T04:00:00.000Z');
      });
    });

    it('a banner change does not mark the day claimed', async () => {
      mockRepo.findByUuid.mockResolvedValue({
        ...mockStreak,
        lastBanner: 'Season-0',
        lastClaimed: CLAIMED_YESTERDAY,
      });

      const result = await service.getUserStreak(UUID);

      expect(result.bannerChanged).toBe(true);
      expect(result.claimedToday).toBe(false);
    });

    it('returns bannerChanged=true when lastBanner differs from current config', async () => {
      mockRepo.findByUuid.mockResolvedValue({
        ...mockStreak,
        lastBanner: 'Season-0',
      });

      const result = await service.getUserStreak(UUID);

      expect(result.bannerChanged).toBe(true);
    });

    it('throws when uuid is empty', async () => {
      await expect(service.getUserStreak('')).rejects.toThrow(
        'UUID is required',
      );
    });
  });

  // ─── canClaimReward ───────────────────────────────────────────────────────────

  describe('canClaimReward()', () => {
    it('can claim when nothing was claimed in the current Arcade day', async () => {
      mockRepo.findByUuid.mockResolvedValue(mockStreak);

      const result = await service.canClaimReward(UUID);

      expect(result.canClaim).toBe(true);
      expect(result.streak).toBeDefined();
    });

    it('cannot claim after a claim in the current Arcade day', async () => {
      mockRepo.findByUuid.mockResolvedValue({
        ...mockStreak,
        lastClaimed: CLAIMED_TODAY,
      });

      const result = await service.canClaimReward(UUID);

      expect(result.canClaim).toBe(false);
    });
  });

  // ─── claimInTransaction ───────────────────────────────────────────────────────

  describe('claimInTransaction()', () => {
    beforeEach(() => {
      mockRepo.incrementStreakInTx.mockImplementation(async () => ({
        ...mockStreak,
        streak: lockedRow.streak + 1,
        totalClaims: lockedRow.totalClaims + 1,
        lastClaimed: NOW,
      }));
    });

    it('increments inside the lock and returns what the grant returns', async () => {
      const grant = jest.fn().mockResolvedValue({ granted: true });

      const result = await service.claimInTransaction(UUID, grant);

      expect(result).toEqual({ granted: true });
      expect(mockRepo.withLockedStreak).toHaveBeenCalledWith(
        UUID,
        expect.any(Function),
      );
      expect(mockRepo.incrementStreakInTx).toHaveBeenCalledWith(fakeTx, UUID);
      expect(grant).toHaveBeenCalledWith(
        fakeTx,
        expect.objectContaining({
          claimDay: '2026-01-15',
          streak: expect.objectContaining({ streak: 4 }),
          reward: expect.objectContaining({ day: 4, amount: 200 }),
        }),
      );
    });

    it('a fresh row can claim in its first Arcade day', async () => {
      lockedRow = {
        ...mockStreak,
        streak: 0,
        totalClaims: 0,
        lastClaimed: NOW,
      };
      const grant = jest.fn().mockResolvedValue('ok');

      await expect(service.claimInTransaction(UUID, grant)).resolves.toBe('ok');

      expect(grant).toHaveBeenCalledWith(
        fakeTx,
        expect.objectContaining({
          reward: expect.objectContaining({ day: 1 }),
        }),
      );
    });

    it('a second claim in the same Arcade day is a 409 with the code and nothing runs', async () => {
      lockedRow = { ...mockStreak, lastClaimed: CLAIMED_TODAY };
      const grant = jest.fn();

      const failure = (await service
        .claimInTransaction(UUID, grant)
        .catch((error: unknown) => error)) as ConflictException;

      expect(failure).toBeInstanceOf(ConflictException);
      expect(failure.getStatus()).toBe(409);
      expect(failure.getResponse()).toMatchObject({
        code: 'ARCADE_STREAK_ALREADY_CLAIMED',
      });
      expect(mockRepo.incrementStreakInTx).not.toHaveBeenCalled();
      expect(grant).not.toHaveBeenCalled();
    });

    it('claiming is allowed at 06:00 Madrid after a claim before it', async () => {
      jest.setSystemTime(new Date('2026-01-15T05:00:00Z'));
      lockedRow = {
        ...mockStreak,
        lastClaimed: new Date('2026-01-15T04:59:00Z'),
      };

      await expect(
        service.claimInTransaction(UUID, async () => 'ok'),
      ).resolves.toBe('ok');
    });

    it('claiming is refused at 05:59 Madrid after a claim in the same Arcade day', async () => {
      jest.setSystemTime(new Date('2026-01-15T04:59:00Z'));
      lockedRow = {
        ...mockStreak,
        lastClaimed: new Date('2026-01-14T05:30:00Z'),
      };

      await expect(
        service.claimInTransaction(UUID, async () => 'ok'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('a grant that throws propagates (the repository rolls the transaction back)', async () => {
      const grant = jest.fn().mockRejectedValue(new Error('grant failed'));

      await expect(service.claimInTransaction(UUID, grant)).rejects.toThrow(
        'grant failed',
      );
    });

    it('a reset earlier today leaves the day claimable (the reset pins last_claimed)', async () => {
      // resetStreak only zeroes the counter; last_claimed still says yesterday.
      mockRepo.resetStreak.mockResolvedValue(true);
      await service.resetUserStreak(UUID);
      lockedRow = { ...mockStreak, streak: 0, lastClaimed: CLAIMED_YESTERDAY };

      await expect(
        service.claimInTransaction(UUID, async () => 'ok'),
      ).resolves.toBe('ok');
    });

    it('a banner change does not mark the day claimed', async () => {
      mockRepo.updateUserStreak.mockResolvedValue({});
      mockRepo.findByUuid.mockResolvedValue(mockStreak);
      await service.updateLastBanner(UUID, 'Season-2');
      lockedRow = {
        ...mockStreak,
        lastBanner: 'Season-2',
        lastClaimed: CLAIMED_YESTERDAY,
      };

      await expect(
        service.claimInTransaction(UUID, async () => 'ok'),
      ).resolves.toBe('ok');
    });
  });

  // ─── resetUserStreak ──────────────────────────────────────────────────────────

  describe('resetUserStreak()', () => {
    it('resets streak and returns success', async () => {
      mockRepo.resetStreak.mockResolvedValue(true);

      const result = await service.resetUserStreak(UUID);

      expect(result.success).toBe(true);
      expect(result.message).toContain('reset');
    });

    it('throws when streak record not found', async () => {
      mockRepo.resetStreak.mockResolvedValue(false);

      await expect(service.resetUserStreak(UUID)).rejects.toThrow(
        'Streak not found or already reset',
      );
    });
  });

  // ─── updateLastBanner ─────────────────────────────────────────────────────────

  describe('updateLastBanner()', () => {
    it('updates banner name on streak', async () => {
      const updatedStreak = { ...mockStreak, lastBanner: 'Season-2' };
      mockRepo.findByUuid.mockResolvedValue(mockStreak);
      mockRepo.updateUserStreak.mockResolvedValue(updatedStreak);

      const result = await service.updateLastBanner(UUID, 'Season-2');

      expect(result.lastBanner).toBe('Season-2');
      expect(mockRepo.updateUserStreak).toHaveBeenCalledWith(
        UUID,
        expect.objectContaining({ lastBanner: 'Season-2' }),
      );
    });

    it('throws when banner name is empty', async () => {
      await expect(service.updateLastBanner(UUID, '')).rejects.toThrow(
        'Banner name is required',
      );
    });

    it('throws when streak record not found', async () => {
      mockRepo.findByUuid.mockResolvedValue(null);

      await expect(service.updateLastBanner(UUID, 'Season-2')).rejects.toThrow(
        'Streak record not found',
      );
    });
  });
});
