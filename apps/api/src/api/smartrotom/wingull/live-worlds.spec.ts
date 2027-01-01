import { wingullHttp } from '../../_utils/http/wingull-http';
import { liveWorlds, noOwnableRegions } from './live-worlds';
jest.mock('../../_utils/http/wingull-http', () => ({
  wingullHttp: { get: jest.fn(), post: jest.fn() },
}));
it('shares lookups and distinguishes offline, unknown and a dimension without coordinates', async () => {
  jest
    .mocked(wingullHttp.post)
    .mockResolvedValueOnce({
      data: { data: { online: true, dimension: 'overworld', x: 3 } },
    })
    .mockResolvedValueOnce({ data: { data: { online: false } } })
    .mockRejectedValueOnce(new Error('timeout'));
  const users = ['a', 'b', 'c'].map((uuid) => ({ uuid }));
  const [a, b] = await Promise.all([liveWorlds(users), liveWorlds(users)]);
  expect(a).toEqual(
    new Map([
      ['a', 'overworld'],
      ['b', null],
      ['c', undefined],
    ]),
  );
  expect(b).toEqual(a);
  expect(wingullHttp.post).toHaveBeenCalledTimes(3);
});
it('does not infer an empty register from a malformed catalog or an ownable plot', async () => {
  for (const [data, empty] of [
    [[{ type: 'PUEBLO' }], true],
    [[{ type: 'PARCELA' }], false],
    [{}, false],
  ] as const) {
    jest.mocked(wingullHttp.get).mockResolvedValueOnce({ data });
    expect(await noOwnableRegions()).toBe(empty);
  }
});
