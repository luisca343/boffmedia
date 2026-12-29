import { RequestRead, beginSignedRead } from '@api/_utils/request-read';
import { NotificationsService } from '../notifications/notifications.service';
import { EventEmitter } from 'node:events';
import { TournamentTrafficMiddleware } from './tournament-traffic.middleware';

describe('Tournament traffic', () => {
  function connection() {
    const req = {} as any;
    const res = Object.assign(new EventEmitter(), {
      setHeader: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    }) as any;
    return { req, res };
  }

  it('overlaps a single read only for the signed account and requested page', async () => {
    const repo = { findByUser: jest.fn(async (id, limit) => [{ id, limit }]) };
    const service = new NotificationsService(repo as never);
    const middleware = new TournamentTrafficMiddleware(undefined, service);
    const results = await Promise.all(
      [10, 20].map(
        (id) =>
          new Promise((resolve, reject) => {
            const { req, res } = connection();
            middleware.use(
              Object.assign(req, {
                method: 'GET',
                originalUrl: '/notifications',
              }),
              res,
              () => {
                (async () => {
                  expect(service.pendingList.take(id, 50)).toBeUndefined();
                  beginSignedRead(id);
                  await Promise.resolve();
                  expect(repo.findByUser).toHaveBeenCalledWith(id, 50);
                  expect(service.pendingList.take(id + 1, 50)).toBeUndefined();
                  expect(service.pendingList.take(id, 20)).toBeUndefined();
                  const rows = await service.list(id);
                  expect(service.pendingList.take(id, 50)).toBeUndefined();
                  res.emit('finish');
                  resolve(rows);
                })().catch(reject);
              },
            );
          }),
      ),
    );
    expect(results).toEqual([[{ id: 10, limit: 50 }], [{ id: 20, limit: 50 }]]);
    expect(repo.findByUser).toHaveBeenCalledTimes(2);
  });
  it('keeps failures with the right request and never retries or reuses the data', async () => {
    const read = new RequestRead<number>();
    const fail = jest.fn().mockRejectedValue(new Error('offline'));
    await read.run(1, fail, async () => {
      beginSignedRead(2);
      beginSignedRead(2);
      await expect(read.take(2, 1)).rejects.toThrow('offline');
      expect(read.take(2, 1)).toBeUndefined();
    });
    expect(fail).toHaveBeenCalledTimes(1);
    expect(read.take(2, 1)).toBeUndefined();
  });
  it.each(['confirm', 'propose'])(
    'prefetches a %s snapshot only for its own match and never writes',
    async (action) => {
      const pendingReport = new RequestRead<number>();
      const repo = { pendingReport, reportContext: jest.fn(async (id) => id) };
      const middleware = new TournamentTrafficMiddleware(repo as never);
      const { req, res } = connection();
      await new Promise<void>((resolve, reject) => {
        middleware.use(
          Object.assign(req, {
            method: 'POST',
            originalUrl: '/tournaments/1/matches/42/' + action,
          }),
          res,
          () => {
            beginSignedRead(7);
            expect(pendingReport.take(7, 43)).toBeUndefined();
            expect(pendingReport.take(8, 42)).toBeUndefined();
            expect(pendingReport.take(7, 42))
              .resolves.toBe(42)
              .then(resolve, reject);
          },
        );
      });
      expect(repo.reportContext).toHaveBeenCalledTimes(1);
    },
  );
  it('lets 512 clients through overlapping routes once and releases each slot once', () => {
    const middleware = new TournamentTrafficMiddleware();
    const served = jest.fn();
    const clients = Array.from({ length: 512 }, connection);
    for (const { req, res } of clients)
      middleware.use(req, res, () => middleware.use(req, res, served));
    expect(served).toHaveBeenCalledTimes(32);
    clients[32].res.emit('close');
    clients[0].res.emit('finish');
    clients[0].res.emit('close');
    expect(served).toHaveBeenCalledTimes(33);
    clients.forEach(({ res }) => res.emit('finish'));
    expect(served).toHaveBeenCalledTimes(511);
  });

  it.each([
    ['POST', 'register'],
    ['PUT', 'teamsheet'],
    ['POST', 'checkin'],
  ])(
    'admits 512 %s %s requests without queuing a rival confirmation',
    (method, action) => {
      const middleware = new TournamentTrafficMiddleware();
      const writes = jest.fn(),
        confirm = jest.fn();
      const burst = Array.from({ length: 513 }, connection);
      for (const { req, res } of burst) {
        middleware.use(
          Object.assign(req, {
            method,
            originalUrl: '/tournaments/1/' + action,
          }),
          res,
          writes,
        );
      }
      expect(writes).toHaveBeenCalledTimes(512);
      const { req, res } = connection();
      middleware.use(
        Object.assign(req, {
          method: 'POST',
          originalUrl: '/tournaments/1/matches/2/confirm',
        }),
        res,
        confirm,
      );
      expect(confirm).toHaveBeenCalledTimes(1);
      burst[0].res.emit('finish');
      expect(writes).toHaveBeenCalledTimes(513);
      burst.forEach(({ res }) => res.emit('close'));
      res.emit('finish');
    },
  );

  it('admits a full polling wave without consuming match or counter slots', async () => {
    const middleware = new TournamentTrafficMiddleware();
    const reads = Array.from({ length: 515 }, connection);
    const read = jest.fn(),
      write = jest.fn(),
      counter = jest.fn();
    const submit = () => {
      const { req, res } = connection();
      middleware.use(
        Object.assign(req, {
          method: 'POST',
          originalUrl: '/tournaments/1/matches/2/confirm',
        }),
        res,
        write,
      );
    };
    submit();
    for (const { req, res } of reads)
      middleware.use(
        Object.assign(req, {
          method: 'GET',
          originalUrl: '/notifications?limit=20',
        }),
        res,
        read,
      );
    expect(read).toHaveBeenCalledTimes(32);
    submit();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(read).toHaveBeenCalledTimes(512);
    expect(write).toHaveBeenCalledTimes(2);
    const { req, res } = connection();
    middleware.use(
      Object.assign(req, {
        method: 'GET',
        originalUrl: '/notifications/unread-count',
      }),
      res,
      counter,
    );
    expect(counter).toHaveBeenCalledTimes(1);
    reads[512].res.emit('close');
    reads[0].res.emit('finish');
    reads[0].res.emit('close');
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(read).toHaveBeenCalledTimes(513);
    reads[1].res.emit('close');
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(read).toHaveBeenCalledTimes(514);
  });

  it('does not start a deferred inbox read after disconnect', async () => {
    const middleware = new TournamentTrafficMiddleware();
    const read = jest.fn();
    const clients = Array.from({ length: 34 }, connection);
    for (const { req, res } of clients)
      middleware.use(
        Object.assign(req, { method: 'GET', originalUrl: '/notifications' }),
        res,
        read,
      );
    clients[32].res.emit('close');
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(read).toHaveBeenCalledTimes(33);
  });
  it('expires waiting requests instead of executing a stale write', () => {
    jest.useFakeTimers();
    try {
      const middleware = new TournamentTrafficMiddleware();
      const served = jest.fn();
      const clients = Array.from({ length: 33 }, connection);
      for (const { req, res } of clients) middleware.use(req, res, served);
      jest.advanceTimersByTime(60000);
      expect(clients[32].res.status).toHaveBeenCalledWith(503);
      clients[0].res.emit('finish');
      expect(served).toHaveBeenCalledTimes(32);
    } finally {
      jest.useRealTimers();
    }
  });
});
