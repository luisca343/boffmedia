import { vgcTemplate } from './vgc-template';
import { selectQualifiers } from './standings.util';
import { sameSeries, circuitTable } from './vgc-circuit';

describe('VGC attendance tables', () => {
  it.each([
    [4, 3, 0],
    [7, 3, 0],
    [8, 3, 2],
    [9, 4, 4],
    [17, 5, 8],
    [33, 6, 8],
    [65, 7, 8],
    [129, 8, 8],
    [226, 8, 8],
    [227, 8, 16],
    [257, 9, 16],
    [409, 9, 16],
    [410, 9, 32],
    [512, 9, 32],
    [513, 10, 32],
  ])('day event %i', (n, r, cut) => {
    const plan = vgcTemplate(n, 1);
    expect(plan[0].rounds).toEqual(r);
    expect(plan[0].advanceCount ?? 0).toEqual(cut);
    expect(plan.length).toEqual(cut ? 2 : 1);
  });
  it.each([
    [4, 3, 0, 0, 0],
    [9, 4, 0, 0, 2],
    [17, 6, 0, 0, 4],
    [33, 7, 0, 0, 6],
    [65, 7, 13, 2, 8],
    [129, 8, 16, 2, 8],
    [257, 8, 16, 3, 8],
    [512, 8, 16, 3, 8],
    [513, 8, 16, 4, 8],
    [1025, 8, 16, 5, 8],
    [2049, 8, 16, 6, 8],
    [4097, 9, 19, 6, 8],
  ])('phased event %i', (n, r, min, r2, cut) => {
    const plan = vgcTemplate(n, 2);
    expect(plan).toEqual(vgcTemplate(n, 3));
    expect(plan[0].rounds).toBe(r);
    if (min) {
      expect(plan[0]).toMatchObject({
        advanceType: 'min_points',
        advanceCount: min,
      });
      expect(plan[1]).toMatchObject({ rounds: r2, carryStandings: true });
    }
    if (cut)
      expect(plan[min ? 1 : 0]).toMatchObject({
        advanceType: 'asymmetric',
        advanceCount: cut,
      });
    expect(plan.every((p) => p.bestOf === 3 && !p.thirdPlace)).toBe(true);
  });
  it('rejects unknown structures', () => {
    for (const [n, d] of [
      [3, 1],
      [8193, 2],
      [42, 4],
    ])
      expect(() => vgcTemplate(n, d)).toThrow();
  });
  it('includes 5-2-1 with 16 points, excludes 15, expands ties only up to 32', () => {
    const values = [18, 16, 16, 15].map((pts) => ({ pts, l: 2 }));
    expect(
      selectQualifiers(
        { advanceType: 'min_points', advanceCount: 16, advanceMaxLosses: null },
        values,
      ),
    ).toHaveLength(3);
    const rule = {
      advanceType: 'asymmetric' as const,
      advanceCount: 2,
      advanceMaxLosses: null,
    };
    expect(selectQualifiers(rule, values)).toHaveLength(3);
    expect(selectQualifiers(rule, Array(40).fill(values[0]))).toHaveLength(32);
  });
});

it('separates season, game, division and circuit and does not expose user ids', () => {
  const event = {
    id: 1,
    circuit: 'Test',
    name: 'Test',
    slug: 'test',
    game: 'VGC',
    gameId: 1,
    division: 'masters',
    tier: 'regional',
    champion: 2,
    start: null,
    season: 2027,
  };
  for (const change of [
    { season: 2028 },
    { division: 'junior' },
    { gameId: 2 },
    { circuit: 'Other' },
  ])
    expect(sameSeries(event, { ...event, ...change })).toBe(false);
  const seats = Array.from({ length: 4 }, (_, i) => ({
    id: i + 1,
    userId: i + 10,
    checkedInAt: new Date(),
    stage: 1,
    seed: i + 1,
    format: 'swiss' as const,
    status: 'active' as const,
    name: 'trainer',
    tournamentId: 1,
  }));
  const data = circuitTable([event], { seats, matches: [] });
  expect(data.rows).toHaveLength(4);
  expect(JSON.stringify(data)).not.toContain('userId');
  expect(data.rows.map((p) => p.points)).toEqual([350, 325, 0, 0]);
});

it('recalculates after a visibility change and separates guests sharing a name', () => {
  const first = {
    id: 1,
    circuit: 'Test',
    name: 'Test',
    slug: 'test',
    game: 'VGC',
    gameId: 1,
    division: 'masters',
    tier: 'cup',
    champion: 1,
    start: null,
    season: 2027,
  };
  const second = {
    ...first,
    id: 2,
    tier: 'challenge',
    champion: 5,
    slug: 'second',
  };
  const seats = Array.from({ length: 8 }, (_, i) => ({
    id: i + 1,
    userId: i % 4 === 0 ? 99 : null,
    checkedInAt: i === 7 ? null : new Date(),
    stage: 1,
    seed: (i % 4) + 1,
    format: 'swiss' as const,
    status: 'active' as const,
    name: 'same name',
    tournamentId: i < 4 ? 1 : 2,
  }));
  const match = {
    tournamentId: 1,
    topParticipantId: 1,
    botParticipantId: 2,
    topScore: 2,
    botScore: 0,
    winnerParticipantId: 1,
    roundNumber: 1,
    status: 'completed' as const,
    bracket: 'swiss' as const,
  };
  const matches = [
    match,
    {
      ...match,
      roundNumber: 2,
      botParticipantId: 3,
      topScore: 1,
      botScore: 1,
      winnerParticipantId: null,
    },
    {
      ...match,
      roundNumber: 3,
      botParticipantId: null,
      status: 'bye' as const,
    },
  ];
  const all = circuitTable([first, second], { seats, matches });
  expect(all.rows).toHaveLength(6);
  expect(all.rows[0]).toMatchObject({ points: 65, played: 2, winRate: 0.75 });
  expect(all.calendar.map((e) => e.attendance)).toEqual([4, 3]);
  const remaining = circuitTable([second], { seats, matches });
  expect(remaining.rows[0]).toMatchObject({
    points: 15,
    played: 0,
    winRate: 0,
  });
  expect(remaining.rows.map((r) => r.points)).toEqual([15, 0, 0]);
});
