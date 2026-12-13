import { Test } from '@nestjs/testing';
import { PasaporteService } from './pasaporte.service';
import { PasaporteRepository } from './pasaporte.repository';
import type { LeaderboardRow, SeasonBattle } from './types/pasaporte.types';

// Season battles + ranking window. The service derives both from the repository's two
// reads; these cases pin the arithmetic (lpAfter/delta), the 100 cap, the opponent
// pass-through and the ranking window shape, including "no uuid ever leaves".

const ME = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const SEASON = {
  id: 1,
  number: 1,
  name: 'Ciclo',
  startsAt: new Date('2026-01-01T00:00:00.000Z'),
  endsAt: new Date('2026-12-31T00:00:00.000Z'),
};

const battle = (
  id: number,
  win: boolean,
  opponent = 'Rival',
): SeasonBattle => ({
  replayId: id,
  win,
  opponent,
  createdAt: new Date(2026, 0, 1, 0, id),
});

const board = (n: number, meAt?: number): LeaderboardRow[] =>
  Array.from({ length: n }, (_, i) => ({
    uuid: i + 1 === meAt ? ME : `other-${i + 1}`,
    username: i + 1 === meAt ? 'Yo' : `Rival${i + 1}`,
    lp: 1000 - i * 10,
    wins: 50 - i,
    losses: i,
  }));

describe('PasaporteService.getSeason — battles and ranking', () => {
  let service: PasaporteService;
  let repo: jest.Mocked<PasaporteRepository>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        PasaporteService,
        {
          provide: PasaporteRepository,
          useValue: {
            findUser: jest.fn().mockResolvedValue({ uuid: ME, username: 'Yo' }),
            findActiveSeason: jest.fn().mockResolvedValue(SEASON),
            seasonBattles: jest.fn().mockResolvedValue([]),
            seasonLeaderboard: jest.fn().mockResolvedValue([]),
          },
        },
      ],
    }).compile();
    service = moduleRef.get(PasaporteService);
    repo = moduleRef.get(PasaporteRepository);
  });

  const positions = (r: { ranking: { position: number }[] }) =>
    r.ranking.map((x) => x.position);

  it('computes lpAfter chronologically and returns newest first', async () => {
    repo.seasonBattles.mockResolvedValue([
      battle(1, true),
      battle(2, false),
      battle(3, true),
    ]);
    const { battles, standing } = await service.getSeason(ME);
    expect(battles.map((b) => b.replayId)).toEqual([3, 2, 1]);
    expect(battles.map((b) => b.lpAfter)).toEqual([28, 8, 20]);
    expect(battles.map((b) => b.delta)).toEqual([20, -12, 20]);
    expect(battles[0].lpAfter).toBe(standing.lp);
  });

  it('floors LP at 0 so a first-battle loss has delta 0 and a following win is exact', async () => {
    repo.seasonBattles.mockResolvedValue([battle(1, false), battle(2, true)]);
    const { battles } = await service.getSeason(ME);
    // chronological: loss -> lp 0 (delta 0); win -> 8 (delta +8)
    expect(battles.map((b) => [b.lpAfter, b.delta])).toEqual([
      [8, 8],
      [0, 0],
    ]);
  });

  it('keeps the newest 100 with the correct lpAfter', async () => {
    repo.seasonBattles.mockResolvedValue(
      Array.from({ length: 130 }, (_, i) => battle(i + 1, true)),
    );
    const { battles, standing } = await service.getSeason(ME);
    expect(battles).toHaveLength(100);
    expect(battles[0].replayId).toBe(130);
    expect(battles[99].replayId).toBe(31);
    expect(battles[0].lpAfter).toBe(130 * 20);
    expect(battles[0].lpAfter).toBe(standing.lp);
    expect(standing.battles).toBe(130);
  });

  it('passes the opponent through for either side', async () => {
    repo.seasonBattles.mockResolvedValue([
      battle(1, true, 'Brock'),
      { ...battle(2, false), opponent: null },
    ]);
    const { battles } = await service.getSeason(ME);
    expect(battles.map((b) => b.opponent)).toEqual([null, 'Brock']);
  });

  it('trainer inside the top 8 -> 8 rows, no duplicate, trainer flagged', async () => {
    repo.seasonLeaderboard.mockResolvedValue(board(20, 3));
    const r = await service.getSeason(ME);
    expect(positions(r)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(r.ranking.filter((x) => x.isTrainer).map((x) => x.position)).toEqual(
      [3],
    );
  });

  it('trainer at 12 -> top 8 plus 11, 12, 13', async () => {
    repo.seasonLeaderboard.mockResolvedValue(board(20, 12));
    const r = await service.getSeason(ME);
    expect(positions(r)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 13]);
    expect(r.ranking.find((x) => x.isTrainer)?.position).toBe(12);
  });

  it('trainer last -> no row after them', async () => {
    repo.seasonLeaderboard.mockResolvedValue(board(20, 20));
    const r = await service.getSeason(ME);
    expect(positions(r)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 19, 20]);
  });

  it('trainer without battles -> top 8 only, nobody flagged', async () => {
    repo.seasonLeaderboard.mockResolvedValue(board(20));
    const r = await service.getSeason(ME);
    expect(positions(r)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(r.ranking.some((x) => x.isTrainer)).toBe(false);
    expect(r.standing.regionRank).toBe(0);
  });

  it('never exposes a uuid on any row', async () => {
    repo.seasonBattles.mockResolvedValue([battle(1, true)]);
    repo.seasonLeaderboard.mockResolvedValue(board(15, 12));
    const r = await service.getSeason(ME);
    for (const row of [...r.ranking, ...r.battles]) {
      expect(Object.keys(row)).not.toContain('uuid');
    }
    expect(JSON.stringify(r.ranking)).not.toContain(ME);
    expect(JSON.stringify(r.ranking)).not.toContain('other-');
  });

  it('no active season -> empty battles and ranking', async () => {
    repo.findActiveSeason.mockResolvedValue(null);
    const r = await service.getSeason(ME);
    expect(r.season).toBeNull();
    expect(r.battles).toEqual([]);
    expect(r.ranking).toEqual([]);
  });
});
