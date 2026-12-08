import { Logger } from '@nestjs/common';
import { ServerFeedService } from './server-feed.service';

const repo = {
  findLatestPublishedIssue: jest.fn(),
  findIssue: jest.fn(),
};
const tournaments = { list: jest.fn() };
const eventos = { listEventos: jest.fn() };

const tournament = (id: number, over = {}) => ({
  id,
  slug: `torneo-${id}`,
  name: `Torneo ${id}`,
  startDate: '2026-12-20T18:00:00.000Z',
  ...over,
});
const evento = (id: number, over = {}) => ({
  id,
  title: `Evento ${id}`,
  opensAt: new Date('2026-12-22T18:00:00.000Z'),
  buildClosedAt: null,
  ratingOpensAt: null,
  ...over,
});

const make = () =>
  new ServerFeedService(repo as never, tournaments as never, eventos as never);

describe('ServerFeedService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    repo.findLatestPublishedIssue.mockResolvedValue(5);
    repo.findIssue.mockResolvedValue({
      issue: 5,
      briefTitle: 'Liga Rotom abierta',
      briefWhen: 'Sáb 20:00',
    });
    tournaments.list.mockImplementation(async ({ status }) =>
      status === 'live' ? [tournament(1)] : [tournament(2)],
    );
    eventos.listEventos.mockImplementation(async ({ status }) =>
      status === 'live' ? [] : [evento(7)],
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('merges the three sources with source, url and ticker flags', async () => {
    const items = await make().getFeed();

    expect(items.map((i) => i.id)).toEqual([
      'brief-5',
      'torneo-1',
      'evento-7',
      'torneo-2',
    ]);
    expect(items[0]).toMatchObject({
      source: 'redaccion',
      url: null,
      ticker: true,
      live: false,
      at: null,
      note: 'Sáb 20:00',
    });
    expect(items[1]).toMatchObject({
      source: 'torneos',
      url: '/torneos/torneo-1',
      ticker: true,
      live: true,
      at: '2026-12-20T18:00:00.000Z',
      note: null,
    });
    expect(items[1]).not.toHaveProperty('when');
    expect(items[2]).toMatchObject({
      source: 'gobierno',
      url: '/smartrotom/gobierno/eventos/7',
      ticker: false,
      live: false,
      at: '2026-12-22T18:00:00.000Z',
    });
    expect(items[3].ticker).toBe(false);
  });

  it('skips a throwing source and still answers with the others (SC-68)', async () => {
    tournaments.list.mockRejectedValue(new Error('db down'));

    const items = await make().getFeed();

    expect(items.map((i) => i.source)).toEqual(['redaccion', 'gobierno']);
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      expect.stringContaining('"torneos" skipped'),
    );
  });

  it('skips a source slower than 800 ms (SC-68)', async () => {
    jest.useFakeTimers();
    eventos.listEventos.mockImplementation(() => new Promise(() => undefined));

    const pending = make().getFeed();
    await jest.advanceTimersByTimeAsync(801);
    const items = await pending;

    expect(items.map((i) => i.source)).toEqual([
      'redaccion',
      'torneos',
      'torneos',
    ]);
  });

  it('answers with an empty list when every source fails', async () => {
    repo.findLatestPublishedIssue.mockRejectedValue(new Error('x'));
    tournaments.list.mockRejectedValue(new Error('x'));
    eventos.listEventos.mockRejectedValue(new Error('x'));

    await expect(make().getFeed()).resolves.toEqual([]);
  });

  it('omits the breve when the issue has none', async () => {
    repo.findIssue.mockResolvedValue({ issue: 5, briefTitle: null });

    const items = await make().getFeed();

    expect(items.some((i) => i.source === 'redaccion')).toBe(false);
  });

  it('serves a second call within 60 s from cache (SC-69)', async () => {
    const service = make();
    await service.getFeed();
    await service.getFeed();

    expect(tournaments.list).toHaveBeenCalledTimes(2); // registration + live, once
    expect(repo.findLatestPublishedIssue).toHaveBeenCalledTimes(1);
  });

  it('refetches once the 60 s are over', async () => {
    jest.useFakeTimers();
    const service = make();
    await service.getFeed();
    jest.setSystemTime(Date.now() + 61_000);
    await service.getFeed();

    expect(repo.findLatestPublishedIssue).toHaveBeenCalledTimes(2);
  });

  it('shares one fetch between concurrent requests', async () => {
    const service = make();
    await Promise.all([
      service.getFeed(),
      service.getFeed(),
      service.getFeed(),
    ]);

    expect(repo.findLatestPublishedIssue).toHaveBeenCalledTimes(1);
  });

  it('returns at most 6 items', async () => {
    tournaments.list.mockImplementation(async ({ status }) =>
      status === 'live'
        ? [tournament(1), tournament(2), tournament(3)]
        : [tournament(4), tournament(5), tournament(6)],
    );

    const items = await make().getFeed();

    expect(items).toHaveLength(6);
  });

  it('interleaves sources so a busy one cannot take every slot', async () => {
    tournaments.list.mockImplementation(async ({ status }) =>
      status === 'live'
        ? [tournament(1), tournament(2), tournament(3)]
        : [tournament(4), tournament(5), tournament(6)],
    );
    eventos.listEventos.mockImplementation(async ({ status }) =>
      status === 'live' ? [] : [evento(7), evento(8), evento(9)],
    );

    const items = await make().getFeed();

    expect(items.map((i) => i.source)).toEqual([
      'redaccion',
      'torneos',
      'gobierno',
      'torneos',
      'gobierno',
      'torneos',
    ]);
    // inside a source: running first
    expect(
      items.filter((i) => i.source === 'torneos').map((i) => i.id),
    ).toEqual(['torneo-1', 'torneo-2', 'torneo-3']);
  });

  it('orders a source live first, then by soonest start', async () => {
    tournaments.list.mockImplementation(async ({ status }) =>
      status === 'live'
        ? [tournament(1, { startDate: '2026-12-30T10:00:00.000Z' })]
        : [
            tournament(2, { startDate: '2026-12-25T10:00:00.000Z' }),
            tournament(3, { startDate: '2026-12-21T10:00:00.000Z' }),
          ],
    );
    eventos.listEventos.mockResolvedValue([]);

    const items = await make().getFeed();

    expect(
      items.filter((i) => i.source === 'torneos').map((i) => i.id),
    ).toEqual(['torneo-1', 'torneo-3', 'torneo-2']);
  });
});
