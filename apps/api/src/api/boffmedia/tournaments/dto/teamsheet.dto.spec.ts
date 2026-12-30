import { sheetPipe } from './teamsheet.dto';

const mon = { name: 'Pikachu', slot: 1, ability: 'Static', moves: ['Protect'] };
it('keeps strict sheet validation, numeric conversion and clearing', async () => {
  for (const mons of [[], [mon]])
    expect(await sheetPipe.transform({ mons })).toEqual({ mons });
  expect(await sheetPipe.transform({ mons: [{ ...mon, slot: '1' }] })).toEqual({
    mons: [mon],
  });
});
it.each([
  { mons: [{ ...mon, hidden: true }] },
  { mons: [{ ...mon, slot: 0 }] },
  { mons: [{ ...mon, moves: ['a', 'b', 'c', 'd', 'e'] }] },
  { mons: [{ ...mon, name: 'a'.repeat(65) }] },
  { mons: [mon], extra: true },
  { mons: Array(7).fill(mon) },
])('rejects invalid submitted fields', async (body) => {
  await expect(sheetPipe.transform(body)).rejects.toMatchObject({
    status: 400,
  });
});
