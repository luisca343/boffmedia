import { NotFoundException } from '@nestjs/common';
import { PublicProfileService } from './public-profile.service';
import { PublicProfileRepository } from './repositories/public-profile.repository';
import { LeaderboardsService } from '@api/boffmedia/events/services/leaderboards.service';

describe('PublicProfileService', () => {
  const repo = {
    findPublicIdentityByHandle: jest.fn(),
    findRoleNames: jest.fn(),
    findTournamentParticipation: jest.fn(),
    findEventParticipation: jest.fn(),
    findEventPoints: jest.fn(),
  };
  const leaderboards = { getUserStanding: jest.fn() };

  const service = new PublicProfileService(
    repo as unknown as PublicProfileRepository,
    leaderboards as unknown as LeaderboardsService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    repo.findPublicIdentityByHandle.mockResolvedValue({ id: 42 });
  });

  describe('getByHandle()', () => {
    it('returns a profile without disclosing a hidden biography', async () => {
      repo.findPublicIdentityByHandle.mockResolvedValue({
        id: 42,
        name: 'ash',
        bio: 'moderated text',
        bioHidden: 1,
      });
      repo.findRoleNames.mockResolvedValue([]);

      await expect(service.getByHandle('ash')).resolves.toMatchObject({
        id: 42,
        name: 'ash',
        bio: null,
      });
    });
  });

  describe('getParticipation()', () => {
    it('404s like the profile when the handle does not resolve', async () => {
      repo.findPublicIdentityByHandle.mockResolvedValue(null);

      await expect(service.getParticipation('nobody')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repo.findTournamentParticipation).not.toHaveBeenCalled();
    });

    it('maps tournaments and events to ISO dates with per-event points', async () => {
      repo.findTournamentParticipation.mockResolvedValue([
        {
          slug: 'copa',
          name: 'Copa',
          status: 'completed',
          gameId: 1,
          gameTitle: 'Pokémon',
          startDate: new Date('2026-05-01T10:00:00.000Z'),
          endDate: null,
          entrantStatus: 'active',
          isChampion: true,
        },
      ]);
      repo.findEventParticipation.mockResolvedValue([
        {
          id: 7,
          title: 'Wingull',
          status: 'active',
          icon: '/i.png',
          gameId: null,
          gameName: null,
          startDate: null,
          endDate: new Date('2026-06-01T00:00:00.000Z'),
        },
        {
          id: 8,
          title: 'Other',
          status: 'completed',
          icon: '/o.png',
          gameId: 2,
          gameName: 'Minecraft',
          startDate: null,
          endDate: null,
        },
      ]);
      repo.findEventPoints.mockResolvedValue(new Map([[7, 120]]));

      const result = await service.getParticipation('ash');

      expect(repo.findEventPoints).toHaveBeenCalledWith(42, [7, 8]);
      expect(result.tournaments).toEqual([
        {
          slug: 'copa',
          name: 'Copa',
          status: 'completed',
          gameId: 1,
          gameTitle: 'Pokémon',
          startDate: '2026-05-01T10:00:00.000Z',
          endDate: null,
          entrantStatus: 'active',
          isChampion: true,
        },
      ]);
      expect(result.events.map((e) => [e.id, e.name, e.points])).toEqual([
        [7, 'Wingull', 120],
        [8, 'Other', 0],
      ]);
      expect(result.events[0].endDate).toBe('2026-06-01T00:00:00.000Z');
    });

    it('returns empty lists for a profile with no public participation', async () => {
      repo.findTournamentParticipation.mockResolvedValue([]);
      repo.findEventParticipation.mockResolvedValue([]);
      repo.findEventPoints.mockResolvedValue(new Map());

      await expect(service.getParticipation('ash')).resolves.toEqual({
        tournaments: [],
        events: [],
      });
    });
  });

  describe('getStanding()', () => {
    it('resolves the handle to a user id and reads the global standing', async () => {
      const standing = { rank: 3, totalRanked: 10 };
      leaderboards.getUserStanding.mockResolvedValue(standing);

      await expect(service.getStanding('ash')).resolves.toBe(standing);
      expect(leaderboards.getUserStanding).toHaveBeenCalledWith(42);
    });

    it('404s for an unknown handle', async () => {
      repo.findPublicIdentityByHandle.mockResolvedValue(null);

      await expect(service.getStanding('nobody')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
