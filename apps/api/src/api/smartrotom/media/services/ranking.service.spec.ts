import { RankingService } from './ranking.service';

jest.mock('@/config/env', () => ({ env: {} }));

describe('RankingService', () => {
  let history: { weeklyRanking: jest.Mock };
  let service: RankingService;

  const rows = (...viewers: number[]) =>
    viewers.map((v, i) => ({
      itemId: `video${i}`.padEnd(11, 'x'),
      viewers: v,
    }));

  beforeEach(() => {
    history = { weeklyRanking: jest.fn() };
    service = new RankingService(history as never);
  });

  it('asks for the 7-day window, 2 viewers minimum, paused players excluded', async () => {
    history.weeklyRanking.mockResolvedValue([]);
    await service.week();
    expect(history.weeklyRanking).toHaveBeenCalledWith({
      windowDays: 7,
      minViewers: 2,
      limit: 20,
      excludePaused: true,
    });
  });

  it('excludes an item with a single viewer', async () => {
    history.weeklyRanking.mockResolvedValue(rows(5, 3, 2, 1));
    const res = await service.week();
    expect(res.items).toHaveLength(3);
  });

  it('two qualifying items give no rail', async () => {
    history.weeklyRanking.mockResolvedValue(rows(5, 2, 1));
    expect((await service.week()).items).toEqual([]);
  });

  it('three qualifying items come back in viewer order, ids only', async () => {
    history.weeklyRanking.mockResolvedValue(rows(9, 4, 2));
    const res = await service.week();
    expect(res.items.map((i) => i.videoId)).toEqual([
      'video0xxxxx',
      'video1xxxxx',
      'video2xxxxx',
    ]);
    expect(res.windowDays).toBe(7);
    for (const item of res.items)
      expect(Object.keys(item)).toEqual(['videoId']);
    expect(JSON.stringify(res)).not.toMatch(/viewers/);
  });

  it('answers from cache for 10 minutes (B-45)', async () => {
    history.weeklyRanking.mockResolvedValue(rows(9, 4, 2));
    await service.week();
    await service.week();
    expect(history.weeklyRanking).toHaveBeenCalledTimes(1);
  });
});
