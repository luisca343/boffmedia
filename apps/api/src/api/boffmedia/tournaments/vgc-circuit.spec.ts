import {
  championshipPoints2027,
  majorCircuit2027,
  type Finish2027,
} from './vgc-circuit';

const entry: Finish2027 = {
  tournamentId: 1,
  circuit: 'A',
  public: true,
  tier: 'regional',
  attendance: 512,
  place: 1,
};
it('uses actual attendance and final place at each 512 cutoff', () => {
  expect(championshipPoints2027(entry)).toBe(350);
  expect(championshipPoints2027({ ...entry, place: 128 })).toBe(80);
  expect(championshipPoints2027({ ...entry, place: 129 })).toBe(0);
  expect(
    championshipPoints2027({ ...entry, place: 129, attendance: 513 }),
  ).toBe(60);
  expect(() => championshipPoints2027({ ...entry, place: 0 })).toThrow();
});
it('counts only five public finishes in the requested circuit across major tiers', () => {
  const results: Finish2027[] = Array.from({ length: 6 }, (_, i) => ({
    ...entry,
    tournamentId: i + 1,
    place: i + 1,
  }));
  results.push(
    { ...entry, tournamentId: 7, tier: 'international' },
    { ...entry, tournamentId: 8, public: false },
    { ...entry, tournamentId: 9, circuit: 'B' },
    { ...entry, tournamentId: 10, circuit: null },
  );
  const summary = majorCircuit2027('A', results);
  expect(summary.scores.map((s) => s.tournamentId)).toEqual([7, 1, 2, 3, 4]);
  expect(summary.total).toBe(1775);
  expect(() => majorCircuit2027('A', [entry, entry])).toThrow();
});

it('counts four cups, four challenges and five major results independently', () => {
  const results: Finish2027[] = [];
  for (const tier of ['cup', 'challenge', 'special'] as const)
    for (let i = 0; i < 6; i++)
      results.push({ ...entry, tier, tournamentId: results.length + 1 });
  expect(majorCircuit2027('A', results).total).toBe(4 * 50 + 4 * 15 + 5 * 350);
  expect(
    championshipPoints2027({ ...entry, tier: 'cup', place: 9, attendance: 47 }),
  ).toBe(0);
  expect(
    championshipPoints2027({ ...entry, tier: 'cup', place: 9, attendance: 48 }),
  ).toBe(20);
  expect(
    championshipPoints2027({
      ...entry,
      tier: 'challenge',
      place: 8,
      attendance: 14,
    }),
  ).toBe(8);
});
